package handlers

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/go-webauthn/webauthn/protocol"
	"github.com/go-webauthn/webauthn/webauthn"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"pudding-resume-backend/config"
	"pudding-resume-backend/database"
	"pudding-resume-backend/middleware"
	"pudding-resume-backend/models"
)

type passkeyUser struct {
	models.User
	keys webauthn.Credentials
}

func (u passkeyUser) WebAuthnID() []byte                         { return []byte(u.ID) }
func (u passkeyUser) WebAuthnName() string                       { return u.Email }
func (u passkeyUser) WebAuthnDisplayName() string                { return u.Username }
func (u passkeyUser) WebAuthnCredentials() []webauthn.Credential { return u.keys }

func loadPasskeyUser(db *gorm.DB, id string) (*passkeyUser, error) {
	var u passkeyUser
	if uuid.Validate(id) != nil {
		return nil, errInvalidFlow
	}
	if err := db.Session(&gorm.Session{}).First(&u.User, "id = ?", id).Error; err != nil {
		return nil, err
	}
	var rows []models.UserPasskey
	if err := db.Where("user_id = ?", id).Find(&rows).Error; err != nil {
		return nil, err
	}
	for _, row := range rows {
		var key webauthn.Credential
		if err := json.Unmarshal([]byte(row.Credential), &key); err != nil {
			return nil, err
		}
		u.keys = append(u.keys, key)
	}
	return &u, nil
}

func registerPasskeys(auth, user *gin.RouterGroup, cfg *config.Config) *webauthn.WebAuthn {
	wa, err := webauthn.New(&webauthn.Config{
		RPID:                   cfg.PasskeyRPID,
		RPDisplayName:          cfg.PasskeyRPName,
		RPOrigins:              []string{cfg.PasskeyOrigin},
		AuthenticatorSelection: protocol.AuthenticatorSelection{UserVerification: protocol.VerificationRequired},
	})
	if err != nil {
		panic(err)
	}
	checkOrigin := func(c *gin.Context) {
		if c.GetHeader("Origin") != cfg.PasskeyOrigin {
			c.AbortWithStatusJSON(403, gin.H{"message": "来源不匹配"})
		}
	}
	begin := func(c *gin.Context) {
		var session *webauthn.SessionData
		var opts any
		var err error
		kind := "login"
		if id := middleware.GetUserID(c); id != "" {
			kind = "register"
			u, e := loadPasskeyUser(database.DB, id)
			if e != nil {
				respondError(c, 400, "账号不可用")
				return
			}
			opts, session, err = wa.BeginRegistration(u, webauthn.WithResidentKeyRequirement(protocol.ResidentKeyRequirementRequired), webauthn.WithExclusions(u.keys.CredentialDescriptors()))
		} else {
			opts, session, err = wa.BeginDiscoverableLogin(webauthn.WithUserVerification(protocol.VerificationRequired))
		}
		data, e := json.Marshal(session)
		id := uuid.NewString()
		if err != nil || e != nil || saveFlow(c, id, kind, string(data)) != nil {
			respondError(c, 500, "无法开始通行密钥验证")
			return
		}
		c.Header("Cache-Control", "no-store")
		c.JSON(200, gin.H{"id": id, "options": opts})
	}
	finish := func(c *gin.Context) {
		uid := middleware.GetUserID(c)
		kind := "login"
		if uid != "" {
			kind = "register"
		}
		f, err := consumeFlow(c.Param("id"), kind)
		var session webauthn.SessionData
		if err != nil || json.Unmarshal([]byte(f.Data), &session) != nil {
			respondError(c, 400, "验证已过期，请重试")
			return
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 128<<10)
		if uid != "" {
			if f.UserID == nil || string(*f.UserID) != uid {
				respondError(c, 403, "用户不匹配")
				return
			}
			err = database.DB.Transaction(func(tx *gorm.DB) error {
				u, err := loadPasskeyUser(tx.Clauses(clause.Locking{Strength: "UPDATE"}), uid)
				if err != nil || u.TokenVersion != f.Version {
					return errInvalidFlow
				}
				key, err := wa.FinishRegistration(u, session, c.Request)
				if err != nil {
					return err
				}
				data, err := json.Marshal(key)
				if err != nil {
					return err
				}
				return tx.Create(&models.UserPasskey{UserID: u.ID, CredentialHash: digest(key.ID), Credential: string(data)}).Error
			})
			if err != nil {
				respondError(c, 400, "通行密钥添加失败")
				return
			}
			c.JSON(200, gin.H{"ok": true})
			return
		}
		var account models.User
		err = database.DB.Transaction(func(tx *gorm.DB) error {
			lookup := func(rawID, handle []byte) (webauthn.User, error) {
				return loadPasskeyUser(tx.Clauses(clause.Locking{Strength: "UPDATE"}), string(handle))
			}
			u, key, err := wa.FinishPasskeyLogin(lookup, session, c.Request)
			if err != nil {
				return err
			}
			account = u.(*passkeyUser).User
			return saveAssertion(tx, account.ID, key)
		})
		if err != nil {
			respondError(c, 400, "通行密钥验证失败")
			return
		}
		completeLogin(c, cfg, account)
	}
	for _, group := range []*gin.RouterGroup{auth, user} {
		group.POST("/passkey/start", checkOrigin, begin)
		group.POST("/passkey/finish/:id", checkOrigin, finish)
	}
	user.POST("/identities/:id/verify", checkOrigin, func(c *gin.Context) {
		u, err := loadPasskeyUser(database.DB, middleware.GetUserID(c))
		if err != nil || len(u.keys) == 0 {
			respondError(c, 400, "没有可用的通行密钥")
			return
		}
		opts, session, err := wa.BeginLogin(u, webauthn.WithUserVerification(protocol.VerificationRequired))
		data, e := json.Marshal(unlinkSession{Target: c.Param("id"), Session: session})
		id := uuid.NewString()
		if err != nil || e != nil || saveFlow(c, id, "unlink", string(data)) != nil {
			respondError(c, 500, "无法开始验证")
			return
		}
		c.Header("Cache-Control", "no-store")
		c.JSON(200, gin.H{"id": id, "options": opts})
	})
	return wa
}

type unlinkSession struct {
	Target  string
	Session *webauthn.SessionData
}

func verifyUnlink(c *gin.Context, tx *gorm.DB, wa *webauthn.WebAuthn, flow models.AuthFlow, target string) error {
	var challenge unlinkSession
	if json.Unmarshal([]byte(flow.Data), &challenge) != nil || challenge.Target != target || challenge.Session == nil {
		return errInvalidFlow
	}
	u, err := loadPasskeyUser(tx, string(*flow.UserID))
	if err != nil {
		return err
	}
	key, err := wa.FinishLogin(u, *challenge.Session, c.Request)
	if err != nil {
		return err
	}
	return saveAssertion(tx, u.ID, key)
}

func saveAssertion(tx *gorm.DB, uid models.UUID, key *webauthn.Credential) error {
	if key.Authenticator.CloneWarning {
		return errors.New("unexpected signature counter")
	}
	data, err := json.Marshal(key)
	if err != nil {
		return err
	}
	return tx.Model(&models.UserPasskey{}).Where("user_id = ? AND credential_hash = ?", uid, digest(key.ID)).Update("credential", string(data)).Error
}

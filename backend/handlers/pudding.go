package handlers

import (
	"errors"
	"log"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"pudding-resume-backend/database"
	"pudding-resume-backend/middleware"
	"pudding-resume-backend/models"
)

var defaultPrices = map[string]int64{"polish": 1, "diagnose": 3, "ats": 3, "service": 3, "translate": 5}
var (
	errFunds     = errors.New("布丁余额不足")
	errPrice     = errors.New("布丁价格已更新，请重新确认")
	errDuplicate = errors.New("该请求已处理，请查看布丁流水")
)

func puddingPrices(db *gorm.DB) (map[string]int64, error) {
	prices := make(map[string]int64)
	for k, v := range defaultPrices {
		prices[k] = v
	}
	var rows []models.PuddingPrice
	if err := db.Find(&rows).Error; err != nil {
		return nil, err
	}
	for _, row := range rows {
		prices[row.Feature] = row.Price
	}
	return prices, nil
}

func createPuddingWallet(tx *gorm.DB, id models.UUID) error {
	const gift = 10
	if err := tx.Create(&models.PuddingWallet{UserID: id, Balance: gift}).Error; err != nil {
		return err
	}
	return tx.Create(&models.PuddingTransaction{ID: models.NewUUID(), UserID: id, RequestID: models.NewUUID(), Feature: "welcome", Status: "completed", Amount: gift}).Error
}

// Lock the account first, including when upgrading an existing account without a wallet.
// No database locks are held while waiting for the model.
func withWallet(db *gorm.DB, id models.UUID, fn func(*gorm.DB, *models.PuddingWallet) error) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var user models.User
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Select("id").Where("id = ?", id).Take(&user).Error; err != nil {
			return err
		}
		var w models.PuddingWallet
		result := tx.Where("user_id = ?", id).Find(&w)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			if err := createPuddingWallet(tx, id); err != nil {
				return err
			}
			if err := tx.Where("user_id = ?", id).Take(&w).Error; err != nil {
				return err
			}
		}
		before := w
		// Recover holds left by a crashed process after the longest upstream timeout.
		if w.Frozen > 0 {
			var stale []models.PuddingTransaction
			if err := tx.Where("user_id = ? AND status = ? AND created_at < ?", id, "pending", time.Now().Add(-15*time.Minute)).Find(&stale).Error; err != nil {
				return err
			}
			for _, entry := range stale {
				if err := settleHold(tx, &w, entry, false); err != nil {
					return err
				}
			}
		}
		if err := fn(tx, &w); err != nil {
			return err
		}
		if w.Balance < 0 || w.Frozen < 0 {
			return errFunds
		}
		if w != before {
			return tx.Save(&w).Error
		}
		return nil
	})
}

func applyPudding(tx *gorm.DB, w *models.PuddingWallet, entry models.PuddingTransaction) error {
	var n int64
	if err := tx.Model(&models.PuddingTransaction{}).Where("user_id = ? AND request_id = ?", w.UserID, entry.RequestID).Count(&n).Error; err != nil {
		return err
	}
	if n > 0 {
		return errDuplicate
	}
	if w.Balance+entry.Amount < 0 {
		return errFunds
	}
	w.Balance += entry.Amount
	if entry.Status == "pending" {
		w.Frozen -= entry.Amount
	}
	return tx.Create(&entry).Error
}

func settleHold(tx *gorm.DB, w *models.PuddingWallet, entry models.PuddingTransaction, success bool) error {
	status := "refunded"
	if success {
		status = "completed"
	}
	r := tx.Model(&models.PuddingTransaction{}).Where("id = ? AND user_id = ? AND status = ?", entry.ID, w.UserID, "pending").Update("status", status)
	if r.Error != nil {
		return r.Error
	}
	if r.RowsAffected != 1 {
		return errDuplicate
	}
	w.Frozen += entry.Amount
	if !success {
		w.Balance -= entry.Amount
	}
	return nil
}

func puddingError(c *gin.Context, err error) {
	switch err {
	case errFunds:
		respondError(c, 402, err.Error())
	case errPrice, errDuplicate:
		respondError(c, 409, err.Error())
	case gorm.ErrRecordNotFound:
		respondError(c, 404, "账号不存在")
	default:
		log.Printf("pudding: %v", err)
		respondError(c, 500, "布丁服务暂不可用")
	}
}

var puddingZone = time.FixedZone("UTC+8", 8*60*60)

func puddingDay(now time.Time) string {
	return now.In(puddingZone).Format(time.DateOnly)
}

func PuddingSummary(c *gin.Context) {
	puddingDaily(c, false)
}

func CheckInPudding(c *gin.Context) {
	puddingDaily(c, true)
}

func puddingDaily(c *gin.Context, claim bool) {
	id := models.UUID(middleware.GetUserID(c))
	var summary gin.H
	err := withWallet(database.DB, id, func(tx *gorm.DB, w *models.PuddingWallet) error {
		// Read the day after acquiring the account lock, including across midnight.
		now := time.Now().In(puddingZone)
		day := puddingDay(now)
		awarded := 0
		if claim && w.LastCheckIn < day {
			entry := models.PuddingTransaction{
				ID: models.NewUUID(), UserID: id, RequestID: models.NewUUID(),
				Feature: "checkin", Status: "completed", Amount: 1, CreatedAt: now,
			}
			if err := applyPudding(tx, w, entry); err != nil {
				return err
			}
			w.LastCheckIn = day
			awarded = 1
		}
		midnight := time.Date(now.Year(), now.Month(), now.Day()+1, 0, 0, 0, 0, puddingZone)
		summary = gin.H{"balance": w.Balance, "checked_in": w.LastCheckIn >= day, "awarded": awarded, "reset_in_ms": midnight.Sub(now).Milliseconds()}
		return nil
	})
	if err != nil {
		puddingError(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	c.JSON(200, summary)
}

func GetPudding(c *gin.Context) {
	id := models.UUID(middleware.GetUserID(c))
	page, _ := strconv.Atoi(c.Query("page"))
	if page < 1 || page > 1000000 {
		page = 1
	}
	var wallet models.PuddingWallet
	var entries []models.PuddingTransaction
	prices, err := puddingPrices(database.DB)
	if err != nil {
		puddingError(c, err)
		return
	}
	err = withWallet(database.DB, id, func(tx *gorm.DB, w *models.PuddingWallet) error {
		wallet = *w
		return tx.Where("user_id = ?", id).Order("created_at desc, id desc").Offset((page - 1) * 20).Limit(21).Find(&entries).Error
	})
	if err != nil {
		puddingError(c, err)
		return
	}
	_, enabled := officialConfig()
	c.JSON(200, gin.H{"wallet": wallet, "official": enabled, "prices": prices, "entries": entries[:min(len(entries), 20)], "more": len(entries) > 20})
}

func GrantPudding(c *gin.Context) {
	var req struct {
		Amount    int64  `json:"amount"`
		RequestID string `json:"request_id"`
	}
	id, err := uuid.Parse(c.Param("id"))
	if err != nil || c.ShouldBindJSON(&req) != nil || req.Amount < 1 || req.Amount > 1000000 || uuid.Validate(req.RequestID) != nil {
		respondError(c, 400, "发放参数无效")
		return
	}
	entry := models.PuddingTransaction{ID: models.NewUUID(), UserID: models.UUID(id.String()), OperatorID: models.UUID(middleware.GetUserID(c)), RequestID: models.UUID(uuid.MustParse(req.RequestID).String()), Feature: "grant", Status: "completed", Amount: req.Amount}
	var balance int64
	err = withWallet(database.DB, entry.UserID, func(tx *gorm.DB, w *models.PuddingWallet) error {
		err := applyPudding(tx, w, entry)
		balance = w.Balance
		return err
	})
	if err != nil {
		puddingError(c, err)
		return
	}
	c.JSON(200, gin.H{"balance": balance})
}

func SetPuddingPrices(c *gin.Context) {
	var prices map[string]int64
	if c.ShouldBindJSON(&prices) != nil || len(prices) != len(defaultPrices) {
		respondError(c, 400, "请提供全部功能价格")
		return
	}
	rows := []models.PuddingPrice{}
	for _, k := range []string{"polish", "ats", "diagnose", "service", "translate"} {
		if prices[k] < 1 || prices[k] > 1000000 {
			respondError(c, 400, "布丁价格无效")
			return
		}
		rows = append(rows, models.PuddingPrice{Feature: k, Price: prices[k]})
	}
	if err := database.DB.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "feature"}}, DoUpdates: clause.AssignmentColumns([]string{"price"})}).Create(&rows).Error; err != nil {
		puddingError(c, err)
		return
	}
	c.JSON(200, prices)
}

type puddingQuote struct {
	RequestID string `json:"request_id"`
	Price     int64  `json:"price"`
}

func officialConfig() (resolvedAIConfig, bool) {
	url := strings.TrimSpace(os.Getenv("PUDDING_AI_URL"))
	key := strings.TrimSpace(os.Getenv("PUDDING_AI_KEY"))
	model := strings.TrimSpace(os.Getenv("PUDDING_AI_MODEL"))
	if url == "" || key == "" || model == "" {
		return resolvedAIConfig{}, false
	}
	return resolvedAIConfig{ApiURL: url, ApiKey: key, Model: model, SystemPrompt: defaultSystemPrompt, Provider: detectAIProvider(url, model)}, true
}

type aiPayment struct {
	entry models.PuddingTransaction
	done  bool
}

func beginAI(c *gin.Context, feature string, quote *puddingQuote, url, key, model string, inputBytes int) (resolvedAIConfig, *aiPayment) {
	empty := resolvedAIConfig{}
	if quote == nil {
		cfg, err := extractAIConfig(c, url, key, model)
		if err != nil {
			respondError(c, 400, err.Error())
			return empty, nil
		}
		return cfg, &aiPayment{done: true}
	}
	if inputBytes > 256*1024 {
		respondError(c, 413, "内容过长，请缩短后再使用官方 AI")
		return empty, nil
	}
	id := middleware.GetUserID(c)
	if id == "" {
		respondError(c, 401, "请登录后使用官方 AI")
		return empty, nil
	}
	requestID, err := uuid.Parse(quote.RequestID)
	if err != nil || url != "" || key != "" || model != "" {
		respondError(c, 400, "官方 AI 请求参数无效")
		return empty, nil
	}
	cfg, enabled := officialConfig()
	if !enabled {
		respondError(c, 503, "官方 AI 尚未启用")
		return empty, nil
	}
	entry := models.PuddingTransaction{ID: models.NewUUID(), UserID: models.UUID(id), RequestID: models.UUID(requestID.String()), Feature: feature, Status: "pending"}
	err = withWallet(database.DB, entry.UserID, func(tx *gorm.DB, w *models.PuddingWallet) error {
		prices, err := puddingPrices(tx)
		if err != nil {
			return err
		}
		if prices[feature] < 1 || prices[feature] != quote.Price {
			return errPrice
		}
		entry.Amount = -prices[feature]
		return applyPudding(tx, w, entry)
	})
	if err != nil {
		puddingError(c, err)
		return empty, nil
	}
	cfg.PuddingTransactionID = entry.ID.String()
	return cfg, &aiPayment{entry: entry}
}

func (p *aiPayment) settle(success bool) error {
	if p.done {
		return nil
	}
	err := withWallet(database.DB, p.entry.UserID, func(tx *gorm.DB, w *models.PuddingWallet) error { return settleHold(tx, w, p.entry, success) })
	if err == nil {
		p.done = true
	} else {
		log.Printf("pudding settlement %s: %v", p.entry.ID, err)
	}
	return err
}

// Provider error bodies can contain account details. Only expose them to custom-key users.
func (p *aiPayment) publicError(err error) error {
	if err != nil && p.entry.ID != "" {
		return errors.New("官方 AI 调用失败，请稍后重试")
	}
	return err
}

func (p *aiPayment) complete(c *gin.Context) bool {
	return c.Request.Context().Err() == nil && p.settle(true) == nil
}

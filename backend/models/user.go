package models

import (
	"time"

	"gorm.io/gorm"
)

// User 用户表 — 存储用户基本信息与认证数据
type User struct {
	ID              UUID           `json:"id" gorm:"type:uuid;primaryKey;comment:用户唯一标识（UUID v4）"`
	Username        string         `json:"username" gorm:"size:64;not null;comment:用户名（展示用，可重复）"`
	Email           string         `json:"email" gorm:"size:128;not null;comment:邮箱地址"`
	Password        string         `json:"-" gorm:"size:256;not null;comment:密码哈希，未设置密码时为空字符串（json:\"-\" 禁止序列化输出）"`
	Avatar          string         `json:"avatar" gorm:"size:512;comment:头像文件路径（相对于 uploads/avatars）"`
	Role            string         `json:"role" gorm:"size:32;default:user;not null;index;comment:用户角色（user / admin）"`
	TokenVersion    int            `json:"-" gorm:"default:0;not null;comment:令牌版本号，递增会使所有旧 token 失效"`
	CreatedAt       time.Time      `json:"created_at" gorm:"comment:注册时间"`
	UpdatedAt       time.Time      `json:"updated_at" gorm:"comment:信息更新时间"`
	LastLoginAt     *time.Time     `json:"last_login_at" gorm:"comment:上一次登录时间"`
	EmailVerifiedAt *time.Time     `json:"email_verified_at" gorm:"index;comment:邮箱验证完成时间"`
	DeletedAt       gorm.DeletedAt `json:"-" gorm:"index;comment:软删除时间（NULL 表示未删除）"`
}

func (User) TableName() string {
	return "user_info"
}

// UserPreference 用户偏好设置表 — 存储用户的个性化配置
type UserPreference struct {
	ID               UUID   `json:"id" gorm:"type:uuid;primaryKey;comment:偏好记录唯一标识（UUID v4）"`
	UserID           UUID   `json:"user_id" gorm:"type:uuid;uniqueIndex;not null;comment:关联的用户ID"`
	AutoSaveInterval int    `json:"auto_save_interval" gorm:"default:120;not null;comment:自动保存间隔（秒），0 表示关闭"`
	AiPolishEnabled  bool   `json:"ai_polish_enabled" gorm:"default:false;not null;comment:是否启用 AI 润色"`
	AiServiceApiUrl  string `json:"ai_service_api_url" gorm:"size:512;default:'';comment:AI 模型 API 地址"`
	AiServiceModel   string `json:"ai_service_model" gorm:"size:128;default:'';comment:AI 模型名称"`
	ThemeMode        string `json:"theme_mode" gorm:"size:16;default:system;not null;comment:UI 主题模式：light / dark / system"`
	Language         string `json:"language" gorm:"size:16;default:zh-CN;not null;comment:界面语言：zh-CN / en-US"`
	// 本地存储偏好
	LocalStorageEnabled bool   `json:"local_storage_enabled" gorm:"default:false;not null;comment:是否启用本地文件存储"`
	LocalStoragePath    string `json:"local_storage_path" gorm:"size:256;default:'';comment:本地存储目录名称（仅用于展示）"`
	AutoScrollSection   bool   `json:"auto_scroll_section" gorm:"default:true;not null;comment:手动展开模块时自动置顶"`
	// 导出偏好
	ExportJsonWithSettings bool      `json:"export_json_with_settings" gorm:"default:false;not null;comment:JSON 导出时是否携带 settings 字段"`
	CreatedAt              time.Time `json:"created_at" gorm:"comment:创建时间"`
	UpdatedAt              time.Time `json:"updated_at" gorm:"comment:更新时间"`
}

func (UserPreference) TableName() string {
	return "user_preference"
}

// UserQuota 用户配额表 — 记录用户的最大简历数、导出次数等配额
type UserQuota struct {
	ID                 UUID      `json:"id" gorm:"type:uuid;primaryKey;comment:配额记录唯一标识（UUID v4）"`
	UserID             UUID      `json:"user_id" gorm:"type:uuid;uniqueIndex;not null;comment:关联的用户ID"`
	MaxResumes         int       `json:"max_resumes" gorm:"default:10;not null;comment:最大简历创建数量"`
	ExportCount        int       `json:"export_count" gorm:"default:100;not null;comment:剩余导出次数"`
	DailyLimitTokens   int       `json:"daily_limit_tokens" gorm:"default:0;not null;comment:每日 AI token 额度预留，0 表示不限"`
	MonthlyLimitTokens int       `json:"monthly_limit_tokens" gorm:"default:0;not null;comment:每月 AI token 额度预留，0 表示不限"`
	UpdatedAt          time.Time `json:"updated_at" gorm:"comment:配额更新时间"`
}

func (UserQuota) TableName() string {
	return "user_quota"
}

// UserStats 用户统计表 — 记录用户的创建简历数、导出次数、编辑时长等累计统计
type UserStats struct {
	ID                  UUID      `json:"id" gorm:"type:uuid;primaryKey;comment:统计记录唯一标识（UUID v4）"`
	UserID              UUID      `json:"user_id" gorm:"type:uuid;uniqueIndex;not null;comment:关联的用户ID"`
	TotalResumesCreated int       `json:"total_resumes_created" gorm:"default:0;not null;comment:累计创建简历数"`
	TotalExports        int       `json:"total_exports" gorm:"default:0;not null;comment:累计导出次数"`
	TotalEditingSeconds int64     `json:"total_editing_seconds" gorm:"default:0;not null;comment:累计编辑时长（秒）"`
	LastActiveAt        time.Time `json:"last_active_at" gorm:"autoCreateTime;comment:最近活跃时间"`
	CreatedAt           time.Time `json:"created_at" gorm:"comment:统计记录创建时间"`
	UpdatedAt           time.Time `json:"updated_at" gorm:"comment:统计记录更新时间"`
}

func (UserStats) TableName() string {
	return "user_stats"
}

// UserDailyStats 每日统计表 — 按天记录用户的简历创建、导出、编辑增量数据
type UserDailyStats struct {
	ID                 UUID   `json:"id" gorm:"type:uuid;primaryKey;comment:每日统计唯一标识（UUID v4）"`
	UserID             UUID   `json:"user_id" gorm:"type:uuid;not null;uniqueIndex:idx_daily_user_date;comment:关联的用户ID"`
	Date               string `json:"date" gorm:"type:date;not null;uniqueIndex:idx_daily_user_date;comment:统计日期"`
	ResumesCreated     int    `json:"resumes_created" gorm:"default:0;not null;comment:当日创建简历数"`
	ExportsCount       int    `json:"exports_count" gorm:"default:0;not null;comment:当日导出次数"`
	EditingSeconds     int64  `json:"editing_seconds" gorm:"default:0;not null;comment:当日编辑时长（秒）"`
	EditCount          int    `json:"edit_count" gorm:"default:0;not null;comment:当日简历保存次数"`
	EditCountEstimated bool   `json:"edit_count_estimated" gorm:"default:false;not null;comment:修改次数是否由旧编辑时长估算"`
}

func (UserDailyStats) TableName() string {
	return "user_daily_stats"
}

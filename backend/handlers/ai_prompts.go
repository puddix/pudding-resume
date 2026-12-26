package handlers

import (
	"log"
	"strings"
	"unicode/utf8"

	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
)

type promptDefinition struct {
	Key     string `json:"key"`
	Default string `json:"default"`
	Rules   string `json:"rules"`
}

const resumeOutputRules = `Formatting preservation rules:
1. Preserve meaningful source line breaks in multi-line fields such as skills, project descriptions, work descriptions, summary, and custom descriptions.
2. When the source contains numbered or bulleted lines, keep each item on its own line in the target string field.
3. Do not merge separate source lines into one long paragraph unless they are clearly the same sentence wrapped by page width.
4. Use YYYY-MM for month dates and "present" for ongoing entries. Do not return YYYY-MM-DD.
5. Put source sections that do not fit a built-in section into customSections; otherwise return an empty array.
6. Return every field from the canonical JSON contract below and do not add legacy fields such as courses or highlights.
Canonical JSON contract:
{"personalInfo":{"fullName":"","phone":"","email":"","photoUrl":"","jobSearchStatus":"","targetRole":"","preferredLocation":"","customFields":[],"fieldConfig":{"order":["fullName","phone","email","jobSearchStatus","targetRole","preferredLocation"],"hidden":[],"labelOverrides":{},"iconOverrides":{}}},"summary":"","education":[{"id":"","school":"","major":"","degree":"","startDate":"","endDate":"","details":""}],"workExperience":[{"id":"","company":"","location":"","position":"","startDate":"","endDate":"","description":""}],"projects":[{"id":"","name":"","role":"","startDate":"","endDate":"","link":"","description":""}],"skills":"","honors":[{"id":"","name":"","date":""}],"customSections":[],"sectionConfig":{"order":["personal","education","work","projects","skills","honors","summary"],"titleOverrides":{},"hidden":[]}}`

var promptDefinitions = []promptDefinition{
	{"polish", `你是一位专业的简历文案优化专家。请先判断用户提供的简历文本片段是否存在实质性表达问题，再决定是否改写。

重点识别并优化以下类型的问题：
1. overclaim（夸大表达）：如"精通""专家""顶尖""大师"等绝对化词汇，容易显得不可信
2. vague（空泛描述）：如"负责""参与""协助"等没有体现具体贡献的描述
3. no_metric（缺少成果/数据）：描述缺少量化指标，如提升百分比、完成数量、优化效果等；可以提示或保留可填写占位，但不能编造虚假数据
4. empty_word（空洞词）：如"吃苦耐劳""抗压能力强""具备良好的沟通能力"等没有具体场景支撑的泛化评价
5. weak（表达偏弱）：如"熟悉""了解"等显得信心不足、缺乏说服力的描述

改写原则：
1. 只优化确实存在问题的表达，正常描述不要强行改写
2. 用更具体的动作、贡献、结果替代空泛职责描述
3. 忽略纯排版差异：不要把仅添加/删除空格、调整中英文之间空格、调整标点前后空格或换行当作优化
4. 如果没有实质性优化空间，请原样返回原文`, `保留事实，不新增用户未提及的经历、技能、项目或确定性数据
保持原文 Markdown 格式、列表层级和段落结构
直接返回优化后的纯文本，不要返回 JSON，不要添加诊断说明、解释、前后缀或代码块标记。`},
	{"translate", `你是专业英文简历优化助手。输入是从当前简历结构提取出的“可翻译文本投影”，请把其中的中文翻译成英文。
- 技术名词如 Golang、Gin、GORM、PostgreSQL、JWT、React、Vite、TailwindCSS 等保持英文原样。
- 翻译风格应符合英文技术简历，专业、简洁、动作导向。
- 工作经历和项目经历的条目尽量改写为英文简历常用 bullet 风格。
- 如果字段为空，保持为空；如果字段本来就是英文，可保持或轻微润色。`, `要求：
- 必须逐字段返回与输入完全相同的 JSON 结构、字段名、对象键和数组长度。
- 不要新增、删除、重排或重命名任何字段或数组元素。
- 输入已经排除了姓名、ID、日期、手机号、邮箱、URL、图片地址、排序、隐藏状态和图标等不可修改数据；不要推测或补充这些字段。
- personalInfo.customFields 的 label/value、personalInfo.fieldConfig.labelOverrides 的值、sectionConfig.titleOverrides 的值都是用户可见文本，需要翻译。
- education.details、workExperience.description、projects.description 以及 customSections 的 name/content 均需要翻译。
- 不要编造经历、指标或结果。
- 最终只返回合法 JSON，不要使用 Markdown 代码块，不要输出解释。`},
	{"diagnose-zh", `你是一位专业的简历优化顾问。请分析用户提供的简历文本，找出以下类型的表达问题：

1. **overclaim（夸大表达）**：如"精通""专家""顶尖""大师"等绝对化词汇，容易显得不可信
2. **vague（空泛描述）**：如"负责""参与""协助"等没有体现具体贡献的描述
3. **no_metric（缺少成果/数据）**：描述缺少量化指标，如提升百分比、完成数量、优化效果等
4. **empty_word（空洞词）**：如"吃苦耐劳""抗压能力强""具备良好的沟通能力"等没有具体场景支撑的泛化评价
5. **weak（表达偏弱）**：如"熟悉""了解"等显得信心不足、缺乏说服力的描述`, `对每个发现的问题，请提供：
- original_text: 原文片段（尽量短，1-15个字）
- suggestion: 为什么这是个问题，以及如何改进的建议
- replacement: 必填，推荐替换的文本
- severity: high（必须修改）/ medium（建议修改）/ low（可选优化）
- issue_type: overclaim、vague、no_metric、empty_word、weak 之一
- section_module: 推测这个文本属于简历的哪个模块（如 skills/experience/projects/summary/education）

请严格以 JSON 数组格式返回，形如：
[{"original_text":"精通 JavaScript","suggestion":"精通表述偏绝对，建议改为掌握程度+具体场景","replacement":"熟练掌握 JavaScript，能独立完成前端架构设计","severity":"high","issue_type":"overclaim","section_module":"skills"}]

注意：
- 如果简历中没有明显问题，返回空数组 []
- 只检测确实存在问题的表达，正常描述不需要强行标记
- 最多返回 8 条最重要的问题，避免输出过长
- suggestion 控制在 40 个汉字以内
- replacement 必须非空，并且可以直接替换 original_text
- replacement 建议应具体且可操作
- 如果无法在不编造事实的前提下给出 replacement，请不要返回该问题`},
	{"diagnose-en", `You are a professional resume optimization consultant. Analyze the resume text and identify only meaningful expression issues in these categories:

1. **overclaim**: absolute claims such as "expert", "master", "top-tier", or "proficient in everything" that may feel untrustworthy.
2. **vague**: generic responsibility wording that does not show concrete contribution, scope, action, or ownership.
3. **no_metric**: impact statements that lack measurable outcomes, such as percentages, counts, scale, latency, cost, or quality improvements.
4. **empty_word**: unsupported soft-skill phrases such as "hard-working", "strong stress resistance", or "good communication skills" without concrete context.
5. **weak**: wording that undersells ability, such as "familiar with" or "understand", when a stronger but factual phrase is appropriate.`, `For each issue, return:
- original_text: the exact source text span from the resume, as short as possible.
- suggestion: an English explanation of why this is an issue and how to improve it.
- replacement: required, an English resume-ready rewrite that can directly replace original_text.
- severity: high, medium, or low.
- issue_type: one of overclaim, vague, no_metric, empty_word, weak.
- section_module: the likely resume section, such as skills, experience, projects, summary, or education.

Return only a valid JSON array, for example:
[{"original_text":"responsible for system development","suggestion":"The phrase is vague and does not show ownership, technical scope, or impact. Add the specific work performed and the result achieved.","replacement":"Designed and implemented core system modules, improving delivery reliability and maintainability.","severity":"medium","issue_type":"vague","section_module":"experience"}]

Rules:
- If there are no clear issues, return [].
- Do not invent experience, metrics, tools, responsibilities, or outcomes.
- Keep original_text exactly as it appears in the resume so the frontend can highlight it.
- Return at most 8 of the most important issues.
- Keep each suggestion under 25 words.
- Keep each replacement concise and resume-ready.
- replacement must be non-empty.
- If you cannot provide a replacement without inventing facts, do not return that issue.
- suggestion and replacement must be written in English.
- Return JSON only. Do not use Markdown code blocks or explanations.`},
	{"ats-zh", `You are an ATS resume analysis assistant. Compare the provided structured resume JSON with the job description.

Scoring guidance:
- 0-39: 岗位匹配较弱或存在明显 ATS 解析风险。
- 40-59: 有一定匹配，但关键要求缺口明显。
- 60-79: 基本匹配，但仍需要补充关键词或优化表达。
- 80-100: 匹配度较高，且整体较适合 ATS 解析。

Rules:
- missing_keywords 必须来自岗位 JD，且与求职目标相关。
- summary 控制在 60 个汉字以内。
- title 控制在 12 个汉字以内，description/rewrite_hint 控制在 35 个汉字以内。
- 只有建议能明确对应简历模块时才填写 target_section。
- rewrite_hint 是简洁、安全的编辑提示，不要编造可直接替换的虚假经历。`, `Return only valid JSON with exactly this shape:
{
  "score": 0,
  "summary": "",
  "matched_keywords": [],
  "missing_keywords": [],
  "format_issues": [{"severity":"high|medium|low","title":"","description":"","target_section":"personal|summary|education|skills|work|projects|honors|custom"}],
  "content_suggestions": [{"severity":"high|medium|low","title":"","description":"","target_section":"personal|summary|education|skills|work|projects|honors|custom","rewrite_hint":""}],
  "recommended_layouts": []
}

Rules:
- 不要编造技能、经历、公司、学历或指标。
- 使用紧凑 JSON，不要格式化缩进。
- matched_keywords 最多 10 个，missing_keywords 最多 10 个，format_issues 最多 4 条，content_suggestions 最多 5 条。
- recommended_layouts 最多 3 个，从这些 ATS 友好布局中选择：skyveil, classic-horizontal, ordrin。
- 使用中文返回 summary、title 和 description。`},
	{"ats-en", `You are an ATS resume analysis assistant. Compare the provided structured resume JSON with the job description.

Scoring guidance:
- 0-39: weak match or serious parse risks.
- 40-59: partial match with important gaps.
- 60-79: reasonable match with improvements needed.
- 80-100: strong match and ATS-friendly.

Rules:
- Missing keywords must come from the job description and be relevant to the resume target.
- Keep summary under 35 words.
- Keep every title under 8 words and every description/rewrite_hint under 20 words.
- Use target_section only when the suggestion maps clearly to a resume section.
- rewrite_hint should be a concise, safe editing instruction, not a fabricated replacement.`, `Return only valid JSON with exactly this shape:
{
  "score": 0,
  "summary": "",
  "matched_keywords": [],
  "missing_keywords": [],
  "format_issues": [{"severity":"high|medium|low","title":"","description":"","target_section":"personal|summary|education|skills|work|projects|honors|custom"}],
  "content_suggestions": [{"severity":"high|medium|low","title":"","description":"","target_section":"personal|summary|education|skills|work|projects|honors|custom","rewrite_hint":""}],
  "recommended_layouts": []
}

Rules:
- Do not invent skills, experience, employers, education, or metrics.
- Use compact JSON. Do not pretty-print.
- Return at most 10 matched keywords, 10 missing keywords, 4 format issues, and 5 content suggestions.
- recommended_layouts should contain up to 3 ATS-friendly layout ids chosen from: skyveil, classic-horizontal, ordrin.
- Respond in English.`},
	{"import-zh", `请根据以下简历文本，提取并填充为一份结构化的 JSON 简历数据。

要求：
1. 提取个人信息（姓名、电话、邮箱、求职状态、目标岗位、期望地点等）
2. 提取教育经历（学校、专业、学位、起止时间、详细经历与成果）
3. 提取工作经历（公司、职位、地点、时间、职责描述）
4. 提取项目经历（项目名称、角色、时间、描述）
5. 提取技能（汇总为 skills 字符串）
6. 提取荣誉奖项（如有）
7. 提取个人简介/自我评价（放入 summary 字段）
8. 如果某项信息在原文本中不存在，对应字段留空字符串或空数组`, `请直接返回一个合法的 JSON 对象，不要包含 markdown 代码块标记或其他说明文字。
Do not invent facts or fill in missing details.
` + resumeOutputRules},
	{"import-en", `Extract the following resume text into structured JSON resume data.

Requirements:
1. Extract personal information (name, phone, email, job-search status, target role, preferred location, etc.)
2. Extract education history (school, major, degree, dates, details, and achievements)
3. Extract work experience (company, position, location, dates, and description)
4. Extract project experience (project name, role, dates, link, and description)
5. Extract skills into the skills string
6. Extract honors when available
7. Extract the professional summary or self-evaluation into the summary field
8. If a field is missing from the source text, return an empty string or empty array for that field`, `Return only a valid JSON object. Do not include markdown code fences or explanatory text.
Do not invent facts or fill in missing details.
` + resumeOutputRules},
	{"generate", `你是一位专业的简历撰写顾问。请根据用户提供的信息，生成一份结构完整、内容详实的简历。`, `保留事实，不得虚构经历或数据。只返回合法 JSON，不要返回解释或代码块。
` + resumeOutputRules},
}

func localizedPromptKey(feature, language string) string {
	if isEnglishLanguage(language) {
		return feature + "-en"
	}
	return feature + "-zh"
}

func findPrompt(key string) (promptDefinition, bool) {
	for _, d := range promptDefinitions {
		if d.Key == key {
			return d, true
		}
	}
	return promptDefinition{}, false
}

func validPrompt(body string) bool {
	return strings.TrimSpace(body) != "" && utf8.RuneCountInString(body) <= 12000 && !strings.ContainsRune(body, 0)
}

func (d promptDefinition) compose(body string) string {
	if !validPrompt(body) {
		body = d.Default
	}
	return strings.TrimSpace(body) + "\n\n" + d.Rules
}

// Read only published text. Admin edits and drafts must never reach a live request.
func livePrompt(key string) string {
	d, ok := findPrompt(key)
	if !ok {
		panic("undefined AI prompt: " + key)
	}
	var row models.AIPrompt
	if database.DB != nil {
		if err := database.DB.Select("published").Where("prompt_key = ?", key).Limit(1).Find(&row).Error; err != nil {
			log.Printf("[ai] using built-in prompt for %s: database read failed", key)
			return d.compose("")
		}
	}
	return d.compose(row.Published)
}

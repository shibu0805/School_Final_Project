# AirGuard AI：AI 空氣品質出門顧問

周一期末專題｜以臺灣空品與氣象開放資料為基礎、依官方健康準則給出個人化出門建議的 LLM Agent。

- **🌐 Demo 網站**：https://school-final-project-993o.onrender.com/
- **💻 GitHub**：https://github.com/shibu0805/School_Final_Project
- **🎬 Demo 影片（10 分鐘）**：（待補上連結）

> Demo 架在 Render 免費方案，閒置一段時間後第一次開啟要等約 30–60 秒喚醒。

## 期末繳交項目

| # | 項目 | 檔案 |
|---|------|------|
| 1 | GitHub + Demo 網站 | 本頁最上方；程式碼在 [`final_project/`](final_project/) |
| 2 | 會議論文格式稿 | [ICEIB 格式（8 頁）](期末繳交/02_會議論文/AirGuard_AI_會議論文_ICEIB格式.pdf)、[IEEE 格式（6 頁）](期末繳交/02_會議論文/AirGuard_AI_會議論文_IEEE格式.pdf)、[LaTeX 原始檔](期末繳交/02_會議論文/LaTeX原始檔/) |
| 3 | 影片 10 分鐘 | 見上方影片連結 |
| 4 | 簡報 PPT | [AirGuard_AI_簡報.pptx](期末繳交/04_簡報/AirGuard_AI_簡報.pptx)（22 頁） |
| 5 | 報告：專案解析（DIC3）+ 資訊圖表 | [專案解析](期末繳交/05_報告_專案解析與資訊圖表/1_AirGuard_AI_期末專題提案解析.pdf)、[資訊圖表](期末繳交/05_報告_專案解析與資訊圖表/2_AirGuard_AI_資訊圖表.png)、[預期貢獻與學術價值](期末繳交/05_報告_專案解析與資訊圖表/3_AirGuard_AI_預期貢獻與學術價值.pdf) |
| 6 | 對話開發 Log | [06_對話開發Log/](期末繳交/06_對話開發Log/)（Claude Code 對話紀錄，金鑰已遮蔽） |

## 資訊圖表

![AirGuard AI 資訊圖表](期末繳交/05_報告_專案解析與資訊圖表/2_AirGuard_AI_資訊圖表.png)

## 本機執行

1. 安裝 Node.js 24 以上
2. 在 `final_project/` 建立 `.env`，填入 `MOENV_API_KEY`、`CWA_API_KEY`（雲端模型另需 Gemini API Key）
3. 雙擊 `final_project/啟動專題.bat`，瀏覽器開啟 http://127.0.0.1:8787

詳細說明見 [final_project/README.md](final_project/README.md)。

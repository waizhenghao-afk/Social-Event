package com.happenu.ai;

import com.happenu.util.JsonUtil;

/**
 * Structured return value from HappenU AI features.
 * Carries transparent AI labeling (ILMU ToS 3.3.12) and graceful fallback state
 * when AIHelper throws AIServiceException.
 */
public class AIResult {
    private final String featureName;
    private final String content;
    private final boolean aiGenerated;
    private final boolean fallbackUsed;
    private final String notice;
    private final String reportFilePath;

    public AIResult(String featureName, String content, boolean aiGenerated,
                    boolean fallbackUsed, String notice, String reportFilePath) {
        this.featureName = featureName;
        this.content = content;
        this.aiGenerated = aiGenerated;
        this.fallbackUsed = fallbackUsed;
        this.notice = notice == null ? "" : notice;
        this.reportFilePath = reportFilePath == null ? "" : reportFilePath;
    }

    public String getFeatureName() { return featureName; }
    public String getContent() { return content; }
    public boolean isAiGenerated() { return aiGenerated; }
    public boolean isFallbackUsed() { return fallbackUsed; }
    public String getNotice() { return notice; }
    public String getReportFilePath() { return reportFilePath; }

    public String toJson() {
        StringBuilder sb = new StringBuilder("{");
        sb.append("\"feature\":").append(JsonUtil.quote(featureName));
        sb.append(",\"content\":").append(JsonUtil.quote(content));
        sb.append(",\"aiGenerated\":").append(aiGenerated);
        sb.append(",\"fallbackUsed\":").append(fallbackUsed);
        sb.append(",\"notice\":").append(JsonUtil.quote(notice));
        if (!reportFilePath.isEmpty()) {
            sb.append(",\"reportFilePath\":").append(JsonUtil.quote(reportFilePath));
        }
        sb.append('}');
        return sb.toString();
    }
}

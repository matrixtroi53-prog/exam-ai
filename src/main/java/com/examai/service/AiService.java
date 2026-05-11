package com.examai.service;

import com.examai.entity.StudentWork;
import com.examai.repository.StudentWorkRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor

public class AiService {

    private final StudentWorkRepository workRepository;
    private final ObjectMapper objectMapper;
    @Value("${app.ai.api-key}")
    private String apiKey;

    @Value("${app.ai.model}")    // ✅
    private String model;

    // Groq üçün düzgün API Base URL
    private static final String API_BASE = "https://api.groq.com/openai/v1/chat/completions";

    private final HttpClient httpClient = HttpClient.newHttpClient();

    @Async("aiExecutor")
    public void evaluateAsync(UUID workId, String code, String criteria, String language) {
        try {
            EvaluationResult eval = callEvaluation(code, criteria, language);
            PlagiarismResult plag = callPlagiarism(code, language);
            saveResults(workId, eval, plag);
            log.info("İş {} qiymətləndirildi. Bal={}, RedFlag={}", workId, eval.score(), plag.isRedFlag());
        } catch (Exception e) {
            log.error("AI xətası workId={}", workId, e);
        }
    }

    @Transactional
    public void saveResults(UUID workId, EvaluationResult eval, PlagiarismResult plag) {
        StudentWork work = workRepository.findById(workId)
                .orElseThrow(() -> new IllegalStateException("İş tapılmadı."));
        work.setAiScore(eval.score());
        work.setAiFeedback(eval.feedback());
        work.setPlagiarismScore(plag.score());
        work.setRedFlag(plag.isRedFlag());
        work.setRedFlagReason(plag.reason());
        work.setEvaluatedAt(LocalDateTime.now());
        workRepository.save(work);
    }
    private EvaluationResult callEvaluation(String code, String criteria, String language) throws Exception {
        String prompt = """
                Sən proqramlaşdırma müəllimisən. %s kodunu bu meyarlara görə qiymətləndir:
                
                MEYARLAR:
                %s
                
                ŞAGİRDİN KODU:
                ```%s
                %s
                ```
                
                Yalnız bu JSON formatında cavab ver, başqa heç nə yazma:
                {"score": <0-100 arası tam ədəd>, "feedback": "<Azərbaycan dilində 2-4 cümlə rəy>"}
                """.formatted(language, criteria, language.toLowerCase(), code);

        String text = sendToGroq(prompt);
        JsonNode json = objectMapper.readTree(cleanJson(text));
        return new EvaluationResult(
                json.get("score").asInt(),
                json.get("feedback").asText()
        );
    }

    private PlagiarismResult callPlagiarism(String code, String language) throws Exception {
        String prompt = """
                %s kodunu analiz et. Bu kod AI tərəfindən yazılıb yoxsa insan tərəfindən?
                
                KOD:
                ```%s
                %s
                ```
                
                Yalnız bu JSON formatında cavab ver, başqa heç nə yazma:
                {
                  "plagiarism_score": <0.00-100.00 arası onluq ədəd>,
                  "is_red_flag": <true və ya false>,
                  "reason": "<şübhə varsa Azərbaycan dilində səbəb, yoxdursa boş string>"
                }
                """.formatted(language, language.toLowerCase(), code);

        String text = sendToGroq(prompt);
        JsonNode json = objectMapper.readTree(cleanJson(text));
        return new PlagiarismResult(
                BigDecimal.valueOf(json.get("plagiarism_score").asDouble()),
                json.get("is_red_flag").asBoolean(),
                json.get("reason").asText()
        );
    }

    private String sendToGroq(String userMessage) throws Exception {
        // Groq üçün OpenAI formatında JSON body
        String body = """
                {
                  "model": "%s",
                  "messages": [
                    {"role": "user", "content": %s}
                  ],
                  "temperature": 0.5
                }
                """.formatted(model, objectMapper.writeValueAsString(userMessage));

        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(API_BASE))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + apiKey) // Groq API key burada göndərilir
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();

        HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());

        if (res.statusCode() != 200) {
            throw new RuntimeException("Groq API xətası: " + res.statusCode() + " -> " + res.body());
        }

        JsonNode root = objectMapper.readTree(res.body());
        return root.path("choices").get(0).path("message").path("content").asText();
    }

    private String cleanJson(String raw) {
        int start = raw.indexOf("{");
        int end = raw.lastIndexOf("}");
        if (start != -1 && end != -1 && end > start) {
            return raw.substring(start, end + 1);
        }
        return raw;
    }

    private record EvaluationResult(int score, String feedback) {}

    private record PlagiarismResult(BigDecimal score, boolean isRedFlag, String reason) {}
}
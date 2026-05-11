package com.examai;

import io.github.cdimascio.dotenv.Dotenv;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class ExamAiApplication {
    public static void main(String[] args) {
//        Dotenv dotenv = Dotenv.configure()
//                .directory("./")
//                .ignoreIfMissing()
//                .load();
//
//        setEnvToSystem("JWT_SECRET", dotenv);
//        setEnvToSystem("JWT_EXPIRATION_MS", dotenv);
//        setEnvToSystem("TEACHER_REGISTRATION_CODE", dotenv);
//        setEnvToSystem("AI_API_KEY", dotenv);
//        setEnvToSystem("AI_MODEL", dotenv);

        SpringApplication.run(ExamAiApplication.class, args);
    }

//    private static void setEnvToSystem(String key, Dotenv dotenv) {
//        String value = dotenv.get(key);
//        if (value != null) {
//            System.setProperty(key, value);
//            System.out.println("DEBUG: " + key + " uğurla yükləndi.");
//        } else {
//            System.err.println("XƏTA: " + key + " .env faylında tapılmadı!");
//        }
//    }
}
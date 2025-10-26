package com.tirashop.controller;

import com.tirashop.service.openAi.KlingTryOnService;

import java.io.IOException;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/tirashop/try-on")
@RequiredArgsConstructor
public class TryOnController {

    private final KlingTryOnService klingTryOnService;

    @PostMapping(consumes = "multipart/form-data")
    public String tryOn(
            @RequestParam("modelImage") MultipartFile modelImage,
            @RequestParam(value = "dressImage", required = false) MultipartFile dressImage,
            @RequestParam(value = "pantsImage", required = false) MultipartFile pantsImage,
            @RequestParam(value = "dressImageUrl", required = false) String dressImageUrl,
            @RequestParam("useImageUrl") boolean useImageUrl) {
        try {
            // Kiểm tra đầu vào
            if (!useImageUrl && (dressImage == null || dressImage.isEmpty())) {
                return "Error: dressImage is required when useImageUrl is false";
            }
            if (useImageUrl && (dressImageUrl == null || dressImageUrl.isEmpty())) {
                return "Error: dressImageUrl is required when useImageUrl is true";
            }
            if (modelImage == null || modelImage.isEmpty()) {
                return "Error: modelImage is required";
            }

            // Gọi service với thêm tham số pantsImage
            String taskId = klingTryOnService.createTryOnTask(modelImage, dressImage, pantsImage, dressImageUrl, useImageUrl);
            return "Task created with task_id: " + taskId;
        } catch (IOException e) {
            return "Error: " + e.getMessage();
        }
    }

    @GetMapping("/{taskId}")
    public ResponseEntity<byte[]> getTryOnResult(@PathVariable String taskId) {
        try {
            byte[] image = klingTryOnService.getTryOnResult(taskId);
            return ResponseEntity.ok()
                    .header("Content-Type", "image/png")
                    .body(image);
        } catch (IOException e) {
            return ResponseEntity.status(500).body(null);
        }
    }

}
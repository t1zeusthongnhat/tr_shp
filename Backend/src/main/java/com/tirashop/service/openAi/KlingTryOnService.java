package com.tirashop.service.openAi;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.util.Base64;
import java.util.List;
import java.util.Map;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.apache.commons.io.IOUtils;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;

@Service
@RequiredArgsConstructor
public class KlingTryOnService {

    private static final String API_URL = "https://api.klingai.com/v1/images/kolors-virtual-try-on";
    private static final Logger log = LoggerFactory.getLogger(KlingTryOnService.class);
    private final TokenService tokenService;


    private String encodeImageToBase64(MultipartFile file) throws IOException {
        byte[] bytes = file.getBytes();
        return Base64.getEncoder().encodeToString(bytes);
    }

    private String encodeImageUrlToBase64(String imageUrl) throws IOException {
        URL url = new URL(imageUrl);
        try (InputStream in = url.openStream()) {
            byte[] imageBytes = IOUtils.toByteArray(in);
            return Base64.getEncoder().encodeToString(imageBytes);
        }
    }

    private String encodeUrl(String url) {
        return url.replace(" ", "%20");
    }

    // Hàm trung gian để kết hợp ảnh áo và quần
    private String combineImagesToBase64(MultipartFile dressImage, MultipartFile pantsImage) throws IOException {
        // Đọc ảnh áo và quần
        BufferedImage dressImg = ImageIO.read(dressImage.getInputStream());
        BufferedImage pantsImg = ImageIO.read(pantsImage.getInputStream());

        // Tạo canvas trắng (kích thước tùy chỉnh, ví dụ 600x800)
        int canvasWidth = 600;
        int canvasHeight = 800;
        BufferedImage canvas = new BufferedImage(canvasWidth, canvasHeight, BufferedImage.TYPE_INT_RGB);
        java.awt.Graphics2D g2d = canvas.createGraphics();
        g2d.setColor(java.awt.Color.WHITE);
        g2d.fillRect(0, 0, canvasWidth, canvasHeight);

        // Điều chỉnh kích thước ảnh áo và quần (nếu cần)
        int imgWidth = 300;
        int imgHeight = 400;
        BufferedImage resizedDress = new BufferedImage(imgWidth, imgHeight, BufferedImage.TYPE_INT_ARGB);
        BufferedImage resizedPants = new BufferedImage(imgWidth, imgHeight, BufferedImage.TYPE_INT_ARGB);
        resizedDress.createGraphics().drawImage(dressImg.getScaledInstance(imgWidth, imgHeight, java.awt.Image.SCALE_SMOOTH), 0, 0, null);
        resizedPants.createGraphics().drawImage(pantsImg.getScaledInstance(imgWidth, imgHeight, java.awt.Image.SCALE_SMOOTH), 0, 0, null);

        // Dán ảnh áo và quần lên canvas
        g2d.drawImage(resizedDress, (canvasWidth - imgWidth) / 2, 50, null); // Áo ở phía trên
        g2d.drawImage(resizedPants, (canvasWidth - imgWidth) / 2, 450, null); // Quần ở phía dưới
        g2d.dispose();

        // Chuyển canvas thành Base64
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(canvas, "jpg", baos);
        return Base64.getEncoder().encodeToString(baos.toByteArray());
    }


    public String createTryOnTask(MultipartFile modelImage, MultipartFile dressImage, MultipartFile pantsImage, String dressImageUrl, boolean useImageUrl)
            throws IOException {
        String apiToken = tokenService.generateApiToken();

        String modelImageBase64 = encodeImageToBase64(modelImage);

        String clothImageBase64OrUrl;
        if (useImageUrl) {
            clothImageBase64OrUrl = encodeImageUrlToBase64(encodeUrl(dressImageUrl));
            log.info("url dc encode: {}", encodeUrl(dressImageUrl));
        } else if (pantsImage != null && !pantsImage.isEmpty()) {
            // Nếu có ảnh quần, kết hợp ảnh áo và quần
            clothImageBase64OrUrl = combineImagesToBase64(dressImage, pantsImage);
            log.info("Combined dress and pants image to Base64");
        } else {
            // Chỉ dùng ảnh áo
            clothImageBase64OrUrl = encodeImageToBase64(dressImage);
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("Authorization", "Bearer " + apiToken);

        String requestBody = String.format(
                "{\"model_name\": \"kolors-virtual-try-on-v1-5\", \"human_image\": \"%s\", \"cloth_image\": \"%s\", \"batch_size\": 1, \"task_type\": \"ai_try_on\"}",
                modelImageBase64, clothImageBase64OrUrl
        );

        HttpEntity<String> request = new HttpEntity<>(requestBody, headers);
        RestTemplate restTemplate = new RestTemplate();
        ResponseEntity<Map> response = restTemplate.exchange(API_URL, HttpMethod.POST, request, Map.class);

        Map responseBody = response.getBody();
        String taskId = (String) ((Map) responseBody.get("data")).get("task_id");
        return taskId;
    }


    public byte[] getTryOnResult(String taskId) throws IOException {
        String url = API_URL + "/" + taskId;

        String apiToken = tokenService.generateApiToken();

        HttpHeaders headers = new HttpHeaders();
        headers.set("Authorization", "Bearer " + apiToken);

        RestTemplate restTemplate = new RestTemplate();
        ResponseEntity<Map> response = restTemplate.exchange(url, HttpMethod.GET,
                new HttpEntity<>(headers), Map.class);

        Map responseBody = response.getBody();
        Map data = (Map) responseBody.get("data");
        Map taskResult = (Map) data.get("task_result");

        List<Map> images = (List<Map>) taskResult.get("images");
        String resultUrl = (String) images.get(0).get("url");

        URL imageUrl = new URL(resultUrl);
        return IOUtils.toByteArray(imageUrl);
    }


}

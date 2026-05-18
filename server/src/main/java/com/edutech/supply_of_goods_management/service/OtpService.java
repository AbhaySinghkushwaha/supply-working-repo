package com.edutech.supply_of_goods_management.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class OtpService {

    private static final int OTP_EXPIRY_MINUTES = 1;

    @Autowired
    private SendGridEmailService emailService;

    private final Map<String, OtpData> otpStore = new ConcurrentHashMap<>();

    // =========================
    // SEND OTP
    // =========================
    public void sendOtp(String email) {

        String normalizedEmail = normalizeEmail(email);

        String otp = generateOtp();
        LocalDateTime expiryTime = LocalDateTime.now().plusMinutes(OTP_EXPIRY_MINUTES);

        // ✅ New OTP always resets verified=false
        otpStore.put(normalizedEmail, new OtpData(otp, expiryTime, false));

        // ✅ If email sending fails, SendGridEmailService throws RuntimeException (as per your service)
        emailService.sendOtpEmail(normalizedEmail, otp);
    }

    // =========================
    // VERIFY OTP
    // =========================
    public boolean verifyOtp(String email, String otp) {

        String normalizedEmail = normalizeEmail(email);
        String enteredOtp = normalizeOtp(otp); // ✅ trims and removes spaces

        OtpData otpData = otpStore.get(normalizedEmail);

        if (otpData == null) {
            return false;
        }

        // ✅ Expired => remove + fail
        if (LocalDateTime.now().isAfter(otpData.getExpiryTime())) {
            otpStore.remove(normalizedEmail);
            return false;
        }

        // ✅ Wrong OTP => do not remove (allows retry within expiry)
        if (!otpData.getOtp().equals(enteredOtp)) {
            return false;
        }

        // ✅ Correct OTP => mark verified
        otpData.setVerified(true);
        return true;
    }

    // =========================
    // CHECK VERIFIED
    // =========================
    public boolean isEmailVerified(String email) {

        String normalizedEmail = normalizeEmail(email);
        OtpData otpData = otpStore.get(normalizedEmail);

        if (otpData == null) {
            return false;
        }

        // If expired, clear and fail
        if (LocalDateTime.now().isAfter(otpData.getExpiryTime())) {
            otpStore.remove(normalizedEmail);
            return false;
        }

        return otpData.isVerified();
    }

    // =========================
    // CLEAR OTP (after successful register)
    // =========================
    public void clearOtp(String email) {
        otpStore.remove(normalizeEmail(email));
    }

    // =========================
    // OTP GENERATION
    // =========================
    private String generateOtp() {
        Random random = new Random();
        int number = 100000 + random.nextInt(900000);
        return String.valueOf(number);
    }

    // =========================
    // NORMALIZERS
    // =========================
    private String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }

    // ✅ Key fix: remove spaces / trim so "123456 " doesn't fail
    private String normalizeOtp(String otp) {
        if (otp == null) return "";
        return otp.trim().replaceAll("\\s+", "");
    }

    // =========================
    // OTP STORAGE CLASS
    // =========================
    private static class OtpData {

        private final String otp;
        private final LocalDateTime expiryTime;
        private boolean verified;

        public OtpData(String otp, LocalDateTime expiryTime, boolean verified) {
            this.otp = otp;
            this.expiryTime = expiryTime;
            this.verified = verified;
        }

        public String getOtp() {
            return otp;
        }

        public LocalDateTime getExpiryTime() {
            return expiryTime;
        }

        public boolean isVerified() {
            return verified;
        }

        public void setVerified(boolean verified) {
            this.verified = verified;
        }
    }
}
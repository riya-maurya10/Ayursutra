package com.ayursutra.service;

import com.ayursutra.constant.Role;

public interface EmailService {

    void sendPasswordResetOtp(String toEmail, String otp);

    default void sendStaffInvitationEmail(String toEmail, String fullName, Role role, String invitationUrl) {
        // Default no-op for legacy single-method stubs
    }

}

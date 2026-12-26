package com.ayursutra.service.impl;

import com.ayursutra.constant.AuditAction;
import com.ayursutra.constant.InvitationStatus;
import com.ayursutra.constant.Role;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.CreateStaffInvitationRequest;
import com.ayursutra.dto.request.StaffRegistrationRequest;
import com.ayursutra.dto.response.StaffInvitationResponse;
import com.ayursutra.entity.*;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.repository.*;
import com.ayursutra.service.AuditService;
import com.ayursutra.service.EmailService;
import com.ayursutra.service.NotificationService;
import com.ayursutra.service.StaffInvitationService;
import com.ayursutra.constant.NotificationType;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class StaffInvitationServiceImpl implements StaffInvitationService {

    private final StaffInvitationRepository staffInvitationRepository;
    private final UserRepository userRepository;
    private final DoctorRepository doctorRepository;
    private final TherapistRepository therapistRepository;
    private final ReceptionistRepository receptionistRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final EmailService emailService;

    private static final String DEFAULT_FRONTEND_URL = "http://localhost:5173";

    @Value("${app.frontend-url:" + DEFAULT_FRONTEND_URL + "}")
    private String frontendUrl = DEFAULT_FRONTEND_URL;

    private String resolveFrontendBaseUrl() {
        if (frontendUrl == null || frontendUrl.isBlank()) {
            return DEFAULT_FRONTEND_URL;
        }
        String normalized = frontendUrl.trim().replaceAll("/+$", "");
        return normalized.isEmpty() ? DEFAULT_FRONTEND_URL : normalized;
    }

    private String buildInvitationLink(String token) {
        return resolveFrontendBaseUrl() + "/staff/register?token=" + token;
    }

    private String generateSecureToken() {
        SecureRandom random = new SecureRandom();
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    private boolean isAcceptedOrRegistered(StaffInvitation invitation) {
        return invitation.getStatus() == InvitationStatus.ACCEPTED
                || (invitation.getRegisteredUserId() != null && !invitation.getRegisteredUserId().isBlank());
    }

    private StaffInvitation reconcileAcceptedStatus(StaffInvitation invitation) {
        if (invitation.getStatus() == InvitationStatus.REVOKED) {
            return invitation;
        }

        if (invitation.getRegisteredUserId() != null && !invitation.getRegisteredUserId().isBlank()) {
            if (invitation.getStatus() != InvitationStatus.ACCEPTED) {
                invitation.setStatus(InvitationStatus.ACCEPTED);
                return staffInvitationRepository.save(invitation);
            }
            return invitation;
        }

        if ((invitation.getStatus() == InvitationStatus.PENDING || invitation.getStatus() == InvitationStatus.EXPIRED)
                && invitation.getEmail() != null && !invitation.getEmail().isBlank()) {
            String normalizedEmail = invitation.getEmail().trim().toLowerCase();
            Optional<User> existingUserOpt = userRepository.findByEmailIgnoreCase(normalizedEmail)
                    .or(() -> userRepository.findByEmail(normalizedEmail));

            if (existingUserOpt.isPresent()) {
                User existingUser = existingUserOpt.get();
                VerificationStatus vs = existingUser.getEffectiveVerificationStatus();
                boolean userRegisteredStaff = existingUser.getRole() == invitation.getRole()
                        && (vs == VerificationStatus.APPROVED || vs == VerificationStatus.PENDING_VERIFICATION);

                if (userRegisteredStaff) {
                    List<StaffInvitation> linked = staffInvitationRepository.findByRegisteredUserId(existingUser.getId());
                    boolean alreadyTracked = linked != null && !linked.isEmpty();
                    if (!alreadyTracked && invitation.getStatus() == InvitationStatus.PENDING) {
                        invitation.setStatus(InvitationStatus.ACCEPTED);
                        invitation.setRegisteredUserId(existingUser.getId());
                        return staffInvitationRepository.save(invitation);
                    }
                }
            }
        }

        return invitation;
    }

    private StaffInvitationResponse toResponse(StaffInvitation invitation) {
        boolean isExpired = invitation.isExpired();
        String link = buildInvitationLink(invitation.getInvitationToken());

        return StaffInvitationResponse.builder()
                .id(invitation.getId())
                .invitationToken(invitation.getInvitationToken())
                .email(invitation.getEmail())
                .fullName(invitation.getFullName())
                .phone(invitation.getPhone())
                .role(invitation.getRole())
                .clinicId(invitation.getClinicId() != null ? invitation.getClinicId() : "CLINIC-MAIN")
                .clinicName(invitation.getClinicName() != null ? invitation.getClinicName() : "AyurSutra Central Clinic")
                .status(isExpired && invitation.getStatus() == InvitationStatus.PENDING ? InvitationStatus.EXPIRED : invitation.getStatus())
                .expiresAt(invitation.getExpiresAt())
                .invitationLink(link)
                .invitedByEmail(invitation.getInvitedByEmail())
                .registeredUserId(invitation.getRegisteredUserId())
                .createdAt(invitation.getCreatedAt())
                .expired(isExpired)
                .build();
    }

    @Override
    public StaffInvitationResponse createInvitation(CreateStaffInvitationRequest request, String adminEmail) {
        if (request == null || request.getEmail() == null || request.getEmail().isBlank()) {
            throw new BadRequestException("Invitation email is required.");
        }
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);

        Optional<User> existingOpt = userRepository.findByEmailIgnoreCase(email)
                .or(() -> userRepository.findByEmail(email));
        if (existingOpt.isPresent()) {
            User existing = existingOpt.get();
            VerificationStatus existingStatus = existing.getEffectiveVerificationStatus();
            VerificationStatus rawStatus = existing.getVerificationStatus();
            if (existingStatus == VerificationStatus.APPROVED) {
                throw new BadRequestException("An approved staff or user account already exists with email: " + email);
            }
            if (existingStatus == VerificationStatus.PENDING_VERIFICATION) {
                throw new BadRequestException("A staff registration is already submitted and pending verification for email: " + email);
            }
            if (rawStatus == VerificationStatus.REJECTED || existingStatus == VerificationStatus.REJECTED) {
                throw new BadRequestException(
                        "An application for email " + email + " was previously rejected. Re-inviting is blocked to preserve existing review records."
                );
            }
            if (rawStatus == VerificationStatus.SUSPENDED || existingStatus == VerificationStatus.SUSPENDED) {
                throw new BadRequestException(
                        "A suspended staff account already exists with email: " + email + ". Manage account status in Staff Verification Center instead of sending a new invitation."
                );
            }
            if (existingStatus == null && !existing.isEnabled()) {
                throw new BadRequestException(
                        "A deactivated staff account already exists with email: " + email + ". Reactivate the existing account instead of sending a new invitation."
                );
            }
        }

        if (doctorRepository.existsByEmailIgnoreCase(email)
                || therapistRepository.existsByEmailIgnoreCase(email)
                || receptionistRepository.existsByEmailIgnoreCase(email)) {
            throw new BadRequestException("A staff profile already exists with email: " + email);
        }

        List<StaffInvitation> existingInvitations = staffInvitationRepository.findByEmailIgnoreCase(email);
        if (existingInvitations != null) {
            for (StaffInvitation existingInv : existingInvitations) {
                StaffInvitation reconciled = reconcileAcceptedStatus(existingInv);
                if (reconciled.getStatus() == InvitationStatus.ACCEPTED) {
                    throw new BadRequestException("This candidate has already accepted an invitation for email: " + email);
                }
            }
        }

        // Check if pending invitation already exists for this email
        Optional<StaffInvitation> previousPendingOpt =
                staffInvitationRepository.findByEmailAndStatus(email, InvitationStatus.PENDING);
        previousPendingOpt.ifPresent(inv -> {
            inv.setStatus(InvitationStatus.REVOKED);
            staffInvitationRepository.save(inv);
        });

        StaffInvitation invitation = new StaffInvitation();
        invitation.setEmail(email);
        invitation.setFullName(request.getFullName() != null ? request.getFullName().trim() : null);
        invitation.setPhone(request.getPhone() != null ? request.getPhone().trim() : null);
        invitation.setRole(request.getRole());
        invitation.setClinicId(request.getClinicId() != null ? request.getClinicId().trim() : "CLINIC-MAIN");
        invitation.setClinicName("AyurSutra Central Clinic");
        invitation.setStatus(InvitationStatus.PENDING);
        invitation.setInvitationToken(generateSecureToken());

        int days = (request.getExpiryDays() != null && request.getExpiryDays() > 0) ? request.getExpiryDays() : 7;
        invitation.setExpiresAt(LocalDateTime.now().plusDays(days));
        invitation.setInvitedByEmail(adminEmail != null ? adminEmail : "admin@ayursutra.com");

        StaffInvitation saved = staffInvitationRepository.save(invitation);
        String invitationLink = buildInvitationLink(saved.getInvitationToken());

        try {
            emailService.sendStaffInvitationEmail(
                    saved.getEmail(),
                    saved.getFullName(),
                    saved.getRole(),
                    invitationLink
            );
        } catch (RuntimeException ex) {
            staffInvitationRepository.delete(saved);
            previousPendingOpt.ifPresent(prev -> {
                prev.setStatus(InvitationStatus.PENDING);
                staffInvitationRepository.save(prev);
            });
            throw ex;
        }

        auditService.log(
                AuditAction.CREATE,
                "StaffInvitation",
                saved.getId(),
                email,
                "Created staff invitation for " + email + " with role " + saved.getRole()
        );

        return toResponse(saved);
    }

    @Override
    public List<StaffInvitationResponse> getAllInvitations(String clinicId, Role role, InvitationStatus status) {
        String activeClinicId = (clinicId != null && !clinicId.isBlank()) ? clinicId : "CLINIC-MAIN";
        List<StaffInvitation> invitations = staffInvitationRepository.findByClinicIdOrderByCreatedAtDesc(activeClinicId);

        List<StaffInvitationResponse> responses = new ArrayList<>();
        LocalDateTime now = LocalDateTime.now();

        for (StaffInvitation inv : invitations) {
            inv = reconcileAcceptedStatus(inv);

            // Check expiry and update if needed
            if (inv.getStatus() == InvitationStatus.PENDING && inv.getExpiresAt() != null && inv.getExpiresAt().isBefore(now)) {
                inv.setStatus(InvitationStatus.EXPIRED);
                staffInvitationRepository.save(inv);
            }

            if (role != null && inv.getRole() != role) {
                continue;
            }
            if (status != null && inv.getStatus() != status) {
                continue;
            }

            responses.add(toResponse(inv));
        }

        return responses;
    }

    @Override
    public StaffInvitationResponse getInvitationByToken(String token) {
        if (token == null || token.isBlank()) {
            throw new RuntimeException("Invitation token is required.");
        }

        StaffInvitation invitation = staffInvitationRepository.findByInvitationToken(token.trim())
                .orElseThrow(() -> new RuntimeException("Invalid or unrecognized invitation link."));

        invitation = reconcileAcceptedStatus(invitation);

        if (invitation.getStatus() == InvitationStatus.REVOKED) {
            throw new RuntimeException("This invitation has been revoked by the clinic administration.");
        }

        if (invitation.getStatus() == InvitationStatus.ACCEPTED) {
            throw new RuntimeException("This invitation has already been used to complete registration.");
        }

        if (invitation.isExpired()) {
            invitation.setStatus(InvitationStatus.EXPIRED);
            staffInvitationRepository.save(invitation);
            throw new RuntimeException("This invitation link has expired. Please contact the clinic administrator for a new invitation.");
        }

        return toResponse(invitation);
    }

    @Override
    public StaffInvitationResponse resendInvitation(String invitationId, String adminEmail) {
        StaffInvitation invitation = staffInvitationRepository.findById(invitationId)
                .orElseThrow(() -> new RuntimeException("Invitation not found with ID: " + invitationId));

        invitation = reconcileAcceptedStatus(invitation);

        if (isAcceptedOrRegistered(invitation)) {
            throw new BadRequestException("Cannot resend an invitation that has already been accepted.");
        }

        if (invitation.getStatus() == InvitationStatus.REVOKED) {
            throw new BadRequestException("Cannot resend a revoked invitation. Please send a new invitation instead.");
        }

        InvitationStatus previousStatus = invitation.getStatus();
        LocalDateTime previousExpiresAt = invitation.getExpiresAt();
        String previousToken = invitation.getInvitationToken();

        invitation.setExpiresAt(LocalDateTime.now().plusDays(7));
        invitation.setStatus(InvitationStatus.PENDING);
        // refresh token so previously issued token is invalidated
        invitation.setInvitationToken(generateSecureToken());
        StaffInvitation saved = staffInvitationRepository.save(invitation);
        String invitationLink = buildInvitationLink(saved.getInvitationToken());

        try {
            emailService.sendStaffInvitationEmail(
                    saved.getEmail(),
                    saved.getFullName(),
                    saved.getRole(),
                    invitationLink
            );
        } catch (RuntimeException ex) {
            saved.setStatus(previousStatus);
            saved.setExpiresAt(previousExpiresAt);
            saved.setInvitationToken(previousToken);
            staffInvitationRepository.save(saved);
            throw ex;
        }

        auditService.log(
                AuditAction.UPDATE,
                "StaffInvitation",
                saved.getId(),
                saved.getEmail(),
                "Resent/extended staff invitation for " + saved.getEmail()
        );

        return toResponse(saved);
    }

    @Override
    public StaffInvitationResponse revokeInvitation(String invitationId, String adminEmail) {
        StaffInvitation invitation = staffInvitationRepository.findById(invitationId)
                .orElseThrow(() -> new RuntimeException("Invitation not found with ID: " + invitationId));

        invitation = reconcileAcceptedStatus(invitation);

        if (isAcceptedOrRegistered(invitation)) {
            throw new BadRequestException("Cannot revoke an invitation that has already been accepted.");
        }

        invitation.setStatus(InvitationStatus.REVOKED);
        StaffInvitation saved = staffInvitationRepository.save(invitation);

        auditService.log(
                AuditAction.DELETE,
                "StaffInvitation",
                saved.getId(),
                saved.getEmail(),
                "Revoked staff invitation for " + saved.getEmail()
        );

        return toResponse(saved);
    }

    @Override
    @Transactional
    public String registerStaff(StaffRegistrationRequest request) {
        String rawToken = request.getToken();
        if (rawToken == null || rawToken.isBlank()) {
            throw new BadRequestException("Invitation token is required.");
        }

        StaffInvitation invitation = staffInvitationRepository.findByInvitationToken(rawToken.trim())
                .orElseThrow(() -> new BadRequestException("Invalid invitation token."));

        invitation = reconcileAcceptedStatus(invitation);

        if (invitation.getStatus() != InvitationStatus.PENDING || invitation.isExpired()) {
            throw new BadRequestException("This invitation is no longer valid or has expired.");
        }

        String invitationEmail = invitation.getEmail().trim().toLowerCase(Locale.ROOT);
        String email = (request.getEmail() != null && !request.getEmail().isBlank())
                ? request.getEmail().trim().toLowerCase(Locale.ROOT)
                : invitationEmail;

        if (!email.equalsIgnoreCase(invitationEmail)) {
            throw new BadRequestException("Registration email does not match the invitation email (" + invitation.getEmail() + ").");
        }

        if (userRepository.existsByEmailIgnoreCase(email) || userRepository.existsByEmail(email)) {
            throw new BadRequestException("An account already exists with email: " + email);
        }

        if (doctorRepository.existsByEmailIgnoreCase(email)
                || therapistRepository.existsByEmailIgnoreCase(email)
                || receptionistRepository.existsByEmailIgnoreCase(email)) {
            throw new BadRequestException("A staff profile already exists with email: " + email);
        }

        // Role and clinic are strictly derived from the verified invitation - applicant cannot alter role!
        Role assignedRole = invitation.getRole();
        String clinicId = invitation.getClinicId() != null ? invitation.getClinicId() : "CLINIC-MAIN";

        String licenseNumber = "REG-PENDING";
        if (assignedRole == Role.DOCTOR) {
            licenseNumber = request.getMedicalRegistrationNumber() != null && !request.getMedicalRegistrationNumber().isBlank()
                    ? request.getMedicalRegistrationNumber().trim()
                    : "REG-PENDING";
            if (!"REG-PENDING".equalsIgnoreCase(licenseNumber) && doctorRepository.existsByLicenseNumber(licenseNumber)) {
                throw new BadRequestException("A doctor with license number " + licenseNumber + " already exists.");
            }
        }

        // 1. Create User
        User user = new User();
        user.setFullName(request.getFullName().trim());
        user.setEmail(email);
        user.setPhone(request.getPhone().trim());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(assignedRole);
        user.setClinicId(clinicId);
        user.setEnabled(false); // Account inactive until verified by admin!
        user.setVerificationStatus(VerificationStatus.PENDING_VERIFICATION);

        User savedUser = userRepository.save(user);

        // 2. Create Role Profile (with userId duplicate safeguard inside same transaction)
        if (assignedRole == Role.DOCTOR) {
            if (doctorRepository.existsByUserId(savedUser.getId())) {
                throw new BadRequestException("A doctor profile already exists for this user.");
            }
            Doctor doctor = new Doctor();
            doctor.setUserId(savedUser.getId());
            doctor.setFullName(savedUser.getFullName());
            doctor.setEmail(savedUser.getEmail());
            doctor.setPhone(savedUser.getPhone());
            doctor.setQualification(request.getQualification() != null ? request.getQualification().trim() : "BAMS");
            doctor.setSpecialization(request.getSpecialization() != null ? request.getSpecialization().trim() : "Ayurveda & Panchakarma");
            doctor.setLicenseNumber(licenseNumber);
            doctor.setStateCouncil(request.getStateCouncil() != null ? request.getStateCouncil().trim() : "");
            doctor.setExperienceYears(request.getExperienceYears() != null ? request.getExperienceYears() : 0);
            doctor.setAddress(request.getAddress());
            doctor.setDegreeCertificateUrl(request.getDegreeCertificateUrl());
            doctor.setRegistrationCertificateUrl(request.getRegistrationCertificateUrl());
            doctor.setAdditionalCertificatesUrl(request.getAdditionalCertificatesUrl());
            doctor.setClinicId(clinicId);
            doctor.setAvailable(false);
            doctorRepository.save(doctor);
        } else if (assignedRole == Role.THERAPIST) {
            if (therapistRepository.existsByUserId(savedUser.getId())) {
                throw new BadRequestException("A therapist profile already exists for this user.");
            }
            Therapist therapist = new Therapist();
            therapist.setUserId(savedUser.getId());
            therapist.setFullName(savedUser.getFullName());
            therapist.setEmail(savedUser.getEmail());
            therapist.setPhone(savedUser.getPhone());
            therapist.setQualification(request.getQualification() != null ? request.getQualification().trim() : "Ayurvedic Therapy Diploma");
            therapist.setSpecialization(request.getSpecialization() != null ? request.getSpecialization().trim() : (request.getTherapistType() != null ? request.getTherapistType() : "Panchakarma"));
            therapist.setTherapistType(request.getTherapistType() != null ? request.getTherapistType() : "Panchakarma Therapist");
            therapist.setExperienceYears(request.getExperienceYears() != null ? request.getExperienceYears() : 0);
            therapist.setTherapySkills(request.getTherapySkills() != null ? request.getTherapySkills() : List.of("Abhyanga", "Shirodhara", "Swedana"));
            therapist.setTrainingCertifications(request.getTrainingCertifications());
            therapist.setQualificationCertificateUrl(request.getQualificationCertificateUrl());
            therapist.setTrainingCertificateUrl(request.getTrainingCertificateUrl());
            therapist.setAddress(request.getAddress());
            therapist.setClinicId(clinicId);
            therapist.setAvailable(false);
            therapistRepository.save(therapist);
        } else if (assignedRole == Role.RECEPTIONIST) {
            if (receptionistRepository.existsByUserId(savedUser.getId())) {
                throw new BadRequestException("A receptionist profile already exists for this user.");
            }
            Receptionist receptionist = new Receptionist();
            receptionist.setUserId(savedUser.getId());
            receptionist.setFullName(savedUser.getFullName());
            receptionist.setEmail(savedUser.getEmail());
            receptionist.setPhone(savedUser.getPhone());
            receptionist.setAddress(request.getAddress());
            receptionist.setIdProofDocumentUrl(request.getIdProofDocumentUrl());
            receptionist.setClinicId(clinicId);
            receptionist.setAvailable(false);
            receptionistRepository.save(receptionist);
        }

        // 3. Mark Invitation Accepted
        invitation.setStatus(InvitationStatus.ACCEPTED);
        invitation.setRegisteredUserId(savedUser.getId());
        staffInvitationRepository.save(invitation);

        auditService.log(
                AuditAction.CREATE,
                "StaffRegistration",
                savedUser.getId(),
                savedUser.getEmail(),
                "Staff member " + savedUser.getFullName() + " completed registration as " + assignedRole + " (Pending Verification)"
        );

        notificationService.sendNotificationToRole(
                Role.ADMIN,
                "New Staff Registration",
                "Staff member " + savedUser.getFullName() + " registered as " + assignedRole + " and is pending verification.",
                NotificationType.STAFF_REGISTRATION,
                "/admin/staff-verifications"
        );

        return "Registration submitted successfully! Your account is now pending verification by the clinic administrator.";
    }
}

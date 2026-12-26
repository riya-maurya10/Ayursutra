package com.ayursutra.service.impl;

import com.ayursutra.constant.NotificationType;
import com.ayursutra.constant.Role;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.RegisterUserRequest;
import com.ayursutra.dto.request.UpdateUserProfileRequest;
import com.ayursutra.dto.response.UserResponse;
import com.ayursutra.entity.Receptionist;
import com.ayursutra.entity.User;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.mapper.UserMapper;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.PatientRepository;
import com.ayursutra.repository.ReceptionistRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.security.UserPrincipal;
import com.ayursutra.service.NotificationService;
import com.ayursutra.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

    private static final Set<Role> STAFF_ROLES =
            EnumSet.of(Role.DOCTOR, Role.THERAPIST, Role.RECEPTIONIST);

    private static final Set<VerificationStatus> BLOCKED_ACTIVATION_STATUSES = EnumSet.of(
            VerificationStatus.PENDING_VERIFICATION,
            VerificationStatus.REJECTED,
            VerificationStatus.SUSPENDED,
            VerificationStatus.INVITED,
            VerificationStatus.INVITATION_EXPIRED
    );

    private final UserRepository userRepository;
    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final DoctorRepository doctorRepository;
    private final TherapistRepository therapistRepository;
    private final ReceptionistRepository receptionistRepository;
    private final PatientRepository patientRepository;
    private final NotificationService notificationService;

    @Override
    @Transactional
    public UserResponse register(RegisterUserRequest request) {

        if (request == null || request.getEmail() == null || request.getEmail().isBlank()) {
            throw new BadRequestException("Email is required");
        }

        Role targetRole = request.getRole() != null ? request.getRole() : Role.PATIENT;
        if (targetRole != Role.PATIENT) {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            boolean isAdmin = authentication != null
                    && authentication.isAuthenticated()
                    && !(authentication instanceof AnonymousAuthenticationToken)
                    && authentication.getAuthorities().stream()
                            .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
            if (!isAdmin) {
                throw new AccessDeniedException("Only clinic administrators can create " + targetRole + " accounts.");
            }
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase(Locale.ROOT);
        String rawTrimmedEmail = request.getEmail().trim();

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)
                || userRepository.existsByEmail(rawTrimmedEmail)
                || doctorRepository.existsByEmailIgnoreCase(normalizedEmail)
                || therapistRepository.existsByEmailIgnoreCase(normalizedEmail)
                || receptionistRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new BadRequestException("An account or staff profile already exists with email: " + normalizedEmail);
        }

        User user = new User();

        user.setFullName(request.getFullName() != null ? request.getFullName().trim() : null);
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setPhone(request.getPhone() != null ? request.getPhone().trim() : null);
        user.setRole(targetRole);
        user.setClinicId("CLINIC-MAIN");
        user.setEnabled(true);
        if (STAFF_ROLES.contains(targetRole)) {
            user.setVerificationStatus(VerificationStatus.APPROVED);
        }

        User savedUser = userRepository.save(user);

        if (savedUser.getRole() == Role.RECEPTIONIST) {
            if (receptionistRepository.existsByUserId(savedUser.getId())) {
                throw new BadRequestException("A receptionist profile already exists for this user.");
            }
            Receptionist receptionist = new Receptionist();
            receptionist.setUserId(savedUser.getId());
            receptionist.setFullName(savedUser.getFullName());
            receptionist.setEmail(savedUser.getEmail());
            receptionist.setPhone(savedUser.getPhone());
            receptionist.setClinicId(savedUser.getClinicId() != null ? savedUser.getClinicId() : "CLINIC-MAIN");
            receptionist.setAvailable(true);
            receptionistRepository.save(receptionist);
        }

        if (savedUser.getRole() == Role.PATIENT) {
            notificationService.sendNotificationToRole(
                    Role.ADMIN,
                    "New Patient Registration",
                    "A new patient " + savedUser.getFullName() + " has registered online.",
                    NotificationType.PATIENT_REGISTRATION,
                    "/admin/patients"
            );
            notificationService.sendNotificationToRole(
                    Role.RECEPTIONIST,
                    "New Patient Registration",
                    "A new patient " + savedUser.getFullName() + " has registered online.",
                    NotificationType.PATIENT_REGISTRATION,
                    "/receptionist/patients"
            );
        }

        return UserMapper.toResponse(savedUser);
    }

    @Override
    public List<UserResponse> getAllUsers() {

        return userRepository.findAll()
                .stream()
                .map(UserMapper::toResponse)
                .toList();
    }

    @Override
    public UserResponse deactivateUser(String userId) {

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new RuntimeException("User not found"));

        user.setEnabled(false);

        userRepository.save(user);

        return UserMapper.toResponse(user);
    }

    @Override
    public UserResponse activateUser(String userId) {

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new RuntimeException("User not found"));

        VerificationStatus explicitStatus = user.getVerificationStatus();
        if (user.getRole() != null
                && STAFF_ROLES.contains(user.getRole())
                && explicitStatus != null
                && BLOCKED_ACTIVATION_STATUSES.contains(explicitStatus)) {
            throw new BadRequestException(
                    "Cannot activate staff account with status " + explicitStatus
                            + ". Staff verification and approval in the Staff Verification Center is required."
            );
        }

        user.setEnabled(true);

        userRepository.save(user);

        return UserMapper.toResponse(user);
    }

    @Override
    public UserResponse getMyProfile() {
        UserPrincipal principal = (UserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        User user = userRepository.findById(principal.getUser().getId())
                .orElse(principal.getUser());
        return UserMapper.toResponse(user);
    }

    @Override
    public UserResponse updateMyProfile(UpdateUserProfileRequest request) {
        UserPrincipal principal = (UserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        User user = userRepository.findById(principal.getUser().getId())
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            user.setFullName(request.getFullName().trim());
        }
        if (request.getPhone() != null && !request.getPhone().isBlank()) {
            user.setPhone(request.getPhone().trim());
        }
        if (request.getGender() != null) {
            user.setGender(request.getGender().trim());
        }
        if (request.getDateOfBirth() != null) {
            user.setDateOfBirth(request.getDateOfBirth());
        }
        if (request.getProfilePictureUrl() != null) {
            user.setProfilePictureUrl(request.getProfilePictureUrl().trim());
        }
        if (request.getEmergencyContact() != null) {
            user.setEmergencyContact(request.getEmergencyContact().trim());
        }
        if (request.getBloodGroup() != null) {
            user.setBloodGroup(request.getBloodGroup().trim());
        }
        if (request.getAddress() != null) {
            user.setAddress(request.getAddress().trim());
        }

        userRepository.save(user);

        // Synchronize corresponding role entity if present
        if (user.getRole() != null) {
            switch (user.getRole()) {
                case DOCTOR -> doctorRepository.findByUserId(user.getId()).ifPresent(doctor -> {
                    doctor.setFullName(user.getFullName());
                    doctor.setPhone(user.getPhone());
                    if (user.getAddress() != null) doctor.setAddress(user.getAddress());
                    doctorRepository.save(doctor);
                });
                case THERAPIST -> therapistRepository.findByUserId(user.getId()).ifPresent(therapist -> {
                    therapist.setFullName(user.getFullName());
                    therapist.setPhone(user.getPhone());
                    if (user.getAddress() != null) therapist.setAddress(user.getAddress());
                    therapistRepository.save(therapist);
                });
                case RECEPTIONIST -> receptionistRepository.findByUserId(user.getId()).ifPresent(receptionist -> {
                    receptionist.setFullName(user.getFullName());
                    receptionist.setPhone(user.getPhone());
                    if (user.getAddress() != null) receptionist.setAddress(user.getAddress());
                    receptionistRepository.save(receptionist);
                });
                case PATIENT -> patientRepository.findByUserId(user.getId()).ifPresent(patient -> {
                    patient.setFullName(user.getFullName());
                    patient.setPhone(user.getPhone());
                    if (user.getAddress() != null) patient.setAddress(user.getAddress());
                    if (user.getGender() != null) patient.setGender(user.getGender());
                    patientRepository.save(patient);
                });
                default -> {}
            }
        }

        return UserMapper.toResponse(user);
    }
}
package com.ayursutra.service.impl;

import com.ayursutra.constant.Role;
import com.ayursutra.constant.VerificationStatus;
import com.ayursutra.dto.request.CreateTherapistWithAccountRequest;
import com.ayursutra.dto.request.TherapistRequest;
import com.ayursutra.dto.response.PatientResponse;
import com.ayursutra.dto.response.TherapistResponse;
import com.ayursutra.entity.Therapist;
import com.ayursutra.entity.TherapySession;
import com.ayursutra.entity.User;
import com.ayursutra.exception.BadRequestException;
import com.ayursutra.mapper.TherapistMapper;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.PatientRepository;
import com.ayursutra.repository.ReceptionistRepository;
import com.ayursutra.repository.TherapistRepository;
import com.ayursutra.repository.TherapySessionRepository;
import com.ayursutra.repository.UserRepository;
import com.ayursutra.security.UserPrincipal;
import com.ayursutra.service.TherapistService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;

@Service
public class TherapistServiceImpl implements TherapistService {

    private final TherapistRepository therapistRepository;
    private final TherapistMapper therapistMapper;
    private final TherapySessionRepository therapySessionRepository;
    private final PatientRepository patientRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final DoctorRepository doctorRepository;
    private final ReceptionistRepository receptionistRepository;

    public TherapistServiceImpl(
            TherapistRepository therapistRepository,
            TherapistMapper therapistMapper,
            TherapySessionRepository therapySessionRepository,
            PatientRepository patientRepository,
            UserRepository userRepository) {
        this(therapistRepository, therapistMapper, therapySessionRepository, patientRepository,
                userRepository, null, null, null);
    }

    @Autowired
    public TherapistServiceImpl(
            TherapistRepository therapistRepository,
            TherapistMapper therapistMapper,
            TherapySessionRepository therapySessionRepository,
            PatientRepository patientRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            DoctorRepository doctorRepository,
            ReceptionistRepository receptionistRepository) {
        this.therapistRepository = therapistRepository;
        this.therapistMapper = therapistMapper;
        this.therapySessionRepository = therapySessionRepository;
        this.patientRepository = patientRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.doctorRepository = doctorRepository;
        this.receptionistRepository = receptionistRepository;
    }

    @Override
    public TherapistResponse createTherapist(
            TherapistRequest request) {

        String normalizedEmail = request.getEmail() != null && !request.getEmail().isBlank()
                ? request.getEmail().trim().toLowerCase(Locale.ROOT)
                : null;
        if (normalizedEmail != null && (therapistRepository.existsByEmailIgnoreCase(normalizedEmail)
                || therapistRepository.existsByEmail(request.getEmail().trim())
                || (doctorRepository != null && doctorRepository.existsByEmailIgnoreCase(normalizedEmail))
                || (receptionistRepository != null && receptionistRepository.existsByEmailIgnoreCase(normalizedEmail)))) {
            throw new BadRequestException(
                    "Therapist or staff profile with this email already exists: " + normalizedEmail
            );
        }

        if (request.getUserId() != null && !request.getUserId().isBlank()) {
            if (therapistRepository.existsByUserId(request.getUserId())) {
                throw new BadRequestException("A therapist profile already exists for this user.");
            }
            User linkedUser = userRepository.findById(request.getUserId())
                    .orElseThrow(() -> new BadRequestException("User not found for ID: " + request.getUserId()));
            if (linkedUser.getRole() != Role.THERAPIST) {
                throw new BadRequestException("User account must have role THERAPIST.");
            }
        }

        Therapist therapist =
                therapistMapper.toEntity(request);
        if (normalizedEmail != null) {
            therapist.setEmail(normalizedEmail);
        }

        Therapist savedTherapist =
                therapistRepository.save(therapist);

        return therapistMapper.toResponse(savedTherapist);
    }

    @Override
    @Transactional
    public TherapistResponse createTherapistWithAccount(CreateTherapistWithAccountRequest request) {
        if (passwordEncoder == null) {
            throw new IllegalStateException("PasswordEncoder is required to create therapist accounts.");
        }

        String normalizedEmail = request.getEmail().trim().toLowerCase(Locale.ROOT);
        String rawTrimmedEmail = request.getEmail().trim();

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)
                || userRepository.existsByEmail(rawTrimmedEmail)
                || therapistRepository.existsByEmailIgnoreCase(normalizedEmail)
                || (doctorRepository != null && doctorRepository.existsByEmailIgnoreCase(normalizedEmail))
                || (receptionistRepository != null && receptionistRepository.existsByEmailIgnoreCase(normalizedEmail))) {
            throw new BadRequestException("An account or staff profile already exists with email: " + normalizedEmail);
        }

        User user = new User();
        user.setFullName(request.getFullName().trim());
        user.setEmail(normalizedEmail);
        user.setPhone(request.getPhone().trim());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(Role.THERAPIST);
        user.setClinicId("CLINIC-MAIN");
        user.setEnabled(true);
        user.setVerificationStatus(VerificationStatus.APPROVED);

        User savedUser = userRepository.save(user);

        if (therapistRepository.existsByUserId(savedUser.getId())) {
            throw new BadRequestException("A therapist profile already exists for this user.");
        }

        Therapist therapist = new Therapist();
        therapist.setUserId(savedUser.getId());
        therapist.setFullName(savedUser.getFullName());
        therapist.setEmail(savedUser.getEmail());
        therapist.setPhone(savedUser.getPhone());
        therapist.setSpecialization(request.getSpecialization().trim());
        therapist.setQualification(request.getQualification().trim());
        therapist.setExperienceYears(request.getExperienceYears());
        therapist.setTherapistType(request.getTherapistType().trim());
        therapist.setClinicId(savedUser.getClinicId() != null ? savedUser.getClinicId() : "CLINIC-MAIN");
        therapist.setAvailable(request.isAvailable());

        Therapist savedTherapist = therapistRepository.save(therapist);

        return therapistMapper.toResponse(savedTherapist, savedUser);
    }

    @Override
    public List<TherapistResponse> getAllTherapists() {

        return therapistRepository.findAll()
                .stream()
                .map(therapistMapper::toResponse)
                .toList();
    }

    @Override
    public TherapistResponse getMyProfile() {

        UserPrincipal principal =
                (UserPrincipal)
                        SecurityContextHolder
                                .getContext()
                                .getAuthentication()
                                .getPrincipal();

        User user = userRepository.findById(principal.getUser().getId())
                .orElse(principal.getUser());

        String userId = user.getId();

        Therapist therapist = therapistRepository.findByUserId(userId)
                .or(() -> therapistRepository.findByEmail(user.getEmail()).map(th -> {
                    th.setUserId(userId);
                    return therapistRepository.save(th);
                }))
                .orElseGet(() -> {
                    Therapist th = new Therapist();
                    th.setUserId(userId);
                    th.setFullName(user.getFullName());
                    th.setEmail(user.getEmail());
                    th.setPhone(user.getPhone());
                    th.setAddress(user.getAddress());
                    th.setAvailable(true);
                    return therapistRepository.save(th);
                });

        return therapistMapper.toResponse(therapist, user);
    }

    @Override
    public TherapistResponse updateMyProfile(com.ayursutra.dto.request.UpdateTherapistProfileRequest request) {
        UserPrincipal principal =
                (UserPrincipal)
                        SecurityContextHolder
                                .getContext()
                                .getAuthentication()
                                .getPrincipal();

        User user = userRepository.findById(principal.getUser().getId())
                .orElseThrow(() -> new RuntimeException("User not found"));

        Therapist therapist = therapistRepository.findByUserId(user.getId())
                .or(() -> therapistRepository.findByEmail(user.getEmail()).map(th -> {
                    th.setUserId(user.getId());
                    return therapistRepository.save(th);
                }))
                .orElseGet(() -> {
                    Therapist th = new Therapist();
                    th.setUserId(user.getId());
                    th.setFullName(user.getFullName());
                    th.setEmail(user.getEmail());
                    th.setPhone(user.getPhone());
                    th.setAddress(user.getAddress());
                    th.setAvailable(true);
                    return therapistRepository.save(th);
                });

        // Update Therapist role-specific fields
        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            therapist.setFullName(request.getFullName().trim());
            user.setFullName(request.getFullName().trim());
        }
        if (request.getPhone() != null && !request.getPhone().isBlank()) {
            therapist.setPhone(request.getPhone().trim());
            user.setPhone(request.getPhone().trim());
        }
        if (request.getSpecialization() != null) {
            therapist.setSpecialization(request.getSpecialization().trim());
        }
        if (request.getQualification() != null) {
            therapist.setQualification(request.getQualification().trim());
        }
        if (request.getExperienceYears() != null) {
            therapist.setExperienceYears(request.getExperienceYears());
        }
        if (request.getTherapistType() != null) {
            therapist.setTherapistType(request.getTherapistType().trim());
        }
        if (request.getTherapySkills() != null) {
            therapist.setTherapySkills(request.getTherapySkills());
        }
        if (request.getTrainingCertifications() != null) {
            therapist.setTrainingCertifications(request.getTrainingCertifications().trim());
        }
        if (request.getAddress() != null) {
            therapist.setAddress(request.getAddress().trim());
            user.setAddress(request.getAddress().trim());
        }
        if (request.getAvailable() != null) {
            therapist.setAvailable(request.getAvailable());
        }

        // Update User personal fields
        if (request.getGender() != null) {
            user.setGender(request.getGender().trim());
        }
        if (request.getDateOfBirth() != null) {
            user.setDateOfBirth(request.getDateOfBirth());
        }
        if (request.getProfilePictureUrl() != null) {
            user.setProfilePictureUrl(request.getProfilePictureUrl().trim());
        }

        userRepository.save(user);
        Therapist updatedTherapist = therapistRepository.save(therapist);

        return therapistMapper.toResponse(updatedTherapist, user);
    }

    @Override
    public List<PatientResponse> getMyPatients() {

        UserPrincipal principal =
                (UserPrincipal)
                        SecurityContextHolder
                                .getContext()
                                .getAuthentication()
                                .getPrincipal();

        User user = principal.getUser();

        String userId = user.getId();

        Therapist therapist =
                therapistRepository.findByUserId(userId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Therapist profile not found"
                                ));

        String therapistId = therapist.getId();

        List<TherapySession> sessions =
                therapySessionRepository.findByTherapistId(therapistId);

        List<String> patientIds =
                sessions.stream()
                        .map(TherapySession::getPatientId)
                        .filter(Objects::nonNull)
                        .distinct()
                        .toList();

        return patientIds.stream()
                .map(patientRepository::findById)
                .filter(Optional::isPresent)
                .map(Optional::get)
                .map(patient -> new PatientResponse(
                        patient.getId(),
                        patient.getUserId(),
                        patient.getFullName(),
                        patient.getEmail(),
                        patient.getPhone(),
                        patient.getAge(),
                        patient.getGender(),
                        patient.getAddress(),
                        patient.getMedicalHistory()
                ))
                .toList();
    }

    @Override
    public TherapistResponse getTherapistById(String id) {

        Therapist therapist =
                therapistRepository.findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Therapist not found"
                                ));

        return therapistMapper.toResponse(therapist);
    }

    @Override
    public TherapistResponse updateTherapist(
            String id,
            TherapistRequest request) {

        Therapist therapist =
                therapistRepository.findById(id)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Therapist not found"
                                ));

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        boolean isTherapist = false;
        if (authentication != null && authentication.getPrincipal() instanceof UserPrincipal principal) {
            User user = principal.getUser();
            isTherapist = principal.getAuthorities().stream()
                    .anyMatch(a -> "ROLE_THERAPIST".equals(a.getAuthority()))
                    || (user != null && user.getRole() != null && "THERAPIST".equals(user.getRole().name()));

            if (isTherapist && !Objects.equals(user != null ? user.getId() : null, therapist.getUserId())) {
                throw new AccessDeniedException(
                        "Access Denied: You are not allowed to update this therapist profile."
                );
            }
        }

        if (!isTherapist && request.getUserId() != null) {
            therapist.setUserId(request.getUserId());
        }
        therapist.setFullName(request.getFullName());
        therapist.setEmail(request.getEmail());
        therapist.setPhone(request.getPhone());
        therapist.setSpecialization(request.getSpecialization());
        therapist.setQualification(request.getQualification());
        therapist.setExperienceYears(
                request.getExperienceYears()
        );
        therapist.setTherapistType(
                request.getTherapistType()
        );
        therapist.setAvailable(request.isAvailable());

        Therapist updatedTherapist =
                therapistRepository.save(therapist);

        return therapistMapper.toResponse(updatedTherapist);
    }
    @Override
    public void deleteTherapist(String id) {

        if (!therapistRepository.existsById(id)) {
            throw new RuntimeException(
                    "Therapist not found"
            );
        }

        therapistRepository.deleteById(id);
    }
}
package com.ayursutra.service.impl;

import com.ayursutra.dto.request.TherapyDependencyRequest;
import com.ayursutra.dto.response.TherapyDependencyResponse;
import com.ayursutra.entity.Doctor;
import com.ayursutra.entity.TherapyDependency;
import com.ayursutra.mapper.TherapyDependencyMapper;
import com.ayursutra.repository.DoctorRepository;
import com.ayursutra.repository.TherapyDependencyRepository;
import com.ayursutra.repository.TherapyRepository;
import com.ayursutra.security.UserPrincipal;
import com.ayursutra.service.TherapyDependencyService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class TherapyDependencyServiceImpl
        implements TherapyDependencyService {

    private final TherapyDependencyRepository dependencyRepository;
    private final TherapyRepository therapyRepository;
    private final TherapyDependencyMapper dependencyMapper;
    private final DoctorRepository doctorRepository;

    public TherapyDependencyServiceImpl(
            TherapyDependencyRepository dependencyRepository,
            TherapyRepository therapyRepository,
            TherapyDependencyMapper dependencyMapper) {
        this(dependencyRepository, therapyRepository, dependencyMapper, null);
    }

    @Autowired
    public TherapyDependencyServiceImpl(
            TherapyDependencyRepository dependencyRepository,
            TherapyRepository therapyRepository,
            TherapyDependencyMapper dependencyMapper,
            @Autowired(required = false) DoctorRepository doctorRepository) {
        this.dependencyRepository = dependencyRepository;
        this.therapyRepository = therapyRepository;
        this.dependencyMapper = dependencyMapper;
        this.doctorRepository = doctorRepository;
    }

    @Override
    public TherapyDependencyResponse createDependency(
            TherapyDependencyRequest request) {

        validateTherapies(request.getTherapyId(),
                request.getRelatedTherapyId());

        if (request.getTherapyId()
                .equals(request.getRelatedTherapyId())) {

            throw new IllegalArgumentException(
                    "A therapy cannot have a dependency on itself"
            );
        }

        if (dependencyRepository
                .existsByTherapyIdAndRelatedTherapyIdAndDependencyType(
                        request.getTherapyId(),
                        request.getRelatedTherapyId(),
                        request.getDependencyType().name())) {

            throw new IllegalArgumentException(
                    "This therapy dependency already exists"
            );
        }

        TherapyDependency dependency =
                dependencyMapper.toEntity(request);

        TherapyDependency saved =
                dependencyRepository.save(dependency);

        return dependencyMapper.toResponse(saved);
    }

    @Override
    public List<TherapyDependencyResponse> getAllDependencies() {

        return dependencyRepository.findAll()
                .stream()
                .map(dependencyMapper::toResponse)
                .toList();
    }

    @Override
    public TherapyDependencyResponse getDependencyById(String id) {

        TherapyDependency dependency =
                dependencyRepository.findById(id)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Therapy dependency not found"
                                ));

        return dependencyMapper.toResponse(dependency);
    }

    @Override
    public List<TherapyDependencyResponse> getDependenciesByTherapy(
            String therapyId) {

        if (!therapyRepository.existsById(therapyId)) {
            throw new IllegalArgumentException(
                    "Therapy not found with ID: " + therapyId
            );
        }

        return dependencyRepository
                .findByTherapyId(therapyId)
                .stream()
                .map(dependencyMapper::toResponse)
                .toList();
    }

    @Override
    public TherapyDependencyResponse updateDependency(
            String id,
            TherapyDependencyRequest request) {

        TherapyDependency dependency =
                dependencyRepository.findById(id)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Therapy dependency not found"
                                ));

        validateTherapies(
                request.getTherapyId(),
                request.getRelatedTherapyId()
        );

        if (request.getTherapyId()
                .equals(request.getRelatedTherapyId())) {

            throw new IllegalArgumentException(
                    "A therapy cannot have a dependency on itself"
            );
        }

        dependencyMapper.updateEntity(dependency, request);

        TherapyDependency updated =
                dependencyRepository.save(dependency);

        return dependencyMapper.toResponse(updated);
    }

    @Override
    public TherapyDependencyResponse approveDependency(String id) {
        TherapyDependency dependency = dependencyRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Therapy dependency not found"));

        String doctorId = resolveAuthenticatedDoctorId();
        dependency.setApprovalStatus(TherapyDependency.ApprovalStatus.APPROVED);
        dependency.setApprovedByDoctorId(doctorId);
        dependency.setApprovedAt(LocalDateTime.now());
        dependency.setActive(true);

        return dependencyMapper.toResponse(dependencyRepository.save(dependency));
    }

    @Override
    public TherapyDependencyResponse rejectDependency(String id) {
        TherapyDependency dependency = dependencyRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Therapy dependency not found"));

        String doctorId = resolveAuthenticatedDoctorId();
        dependency.setApprovalStatus(TherapyDependency.ApprovalStatus.REJECTED);
        dependency.setApprovedByDoctorId(doctorId);
        dependency.setApprovedAt(LocalDateTime.now());
        dependency.setActive(false);

        return dependencyMapper.toResponse(dependencyRepository.save(dependency));
    }

    private String resolveAuthenticatedDoctorId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            throw new AccessDeniedException("Doctor authentication is required to approve or reject clinical rules.");
        }
        boolean isDoctor = principal.getAuthorities().stream()
                .anyMatch(a -> "ROLE_DOCTOR".equals(a.getAuthority()));
        if (!isDoctor) {
            throw new AccessDeniedException("Only a qualified doctor can approve or reject clinical dependency rules.");
        }
        String userId = principal.getUser().getId();
        if (doctorRepository != null) {
            return doctorRepository.findByUserId(userId)
                    .map(Doctor::getId)
                    .orElse(userId);
        }
        return userId;
    }

    @Override
    public void deleteDependency(String id) {

        if (!dependencyRepository.existsById(id)) {
            throw new IllegalArgumentException(
                    "Therapy dependency not found"
            );
        }

        dependencyRepository.deleteById(id);
    }

    private void validateTherapies(
            String therapyId,
            String relatedTherapyId) {

        if (!therapyRepository.existsById(therapyId)) {
            throw new IllegalArgumentException(
                    "Therapy not found with ID: " + therapyId
            );
        }

        if (!therapyRepository.existsById(relatedTherapyId)) {
            throw new IllegalArgumentException(
                    "Related therapy not found with ID: "
                            + relatedTherapyId
            );
        }
    }
}

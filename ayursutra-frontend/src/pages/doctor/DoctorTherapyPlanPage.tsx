import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams, useLocation } from "react-router-dom";

import {
  getPatientById,
  getMyDoctorProfile,
} from "../../services/doctor/doctorService";

import type {
  PatientResponse,
} from "../../services/doctor/doctorService";

import {
  getAllTherapies,
} from "../../services/therapy/therapyService";

import type {
  Therapy,
} from "../../services/therapy/therapyService";

import {
  createTherapyPlan,
  getTherapyPlanById,
  updateTherapyPlan,
  type CreateTherapyPlanRequest,
  type TherapyPlanItem,
} from "../../services/therapyPlan/therapyPlanService";
import type { PrescribedMedicineItem } from "../../types/emr";
import BodyMapSelector from "../../components/common/BodyMapSelector";

type FrequencyMode = "SINGLE_DAY" | "EVERY_DAY" | "ALTERNATE_DAYS" | "CUSTOM_SESSIONS";

// =====================================================
// COMPONENT
// =====================================================

function DoctorTherapyPlanPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const editPlanId = searchParams.get("editPlanId");

  // ---------------------------------------------------
  // PATIENT
  // ---------------------------------------------------

  const [patient, setPatient] =
    useState<PatientResponse | null>(null);

  const [doctorId, setDoctorId] =
    useState("");

  const [patientLoading, setPatientLoading] =
    useState(true);

  // ---------------------------------------------------
  // THERAPIES
  // ---------------------------------------------------

  const [therapies, setTherapies] =
    useState<Therapy[]>([]);

  const [therapyLoading, setTherapyLoading] =
    useState(true);

  // ---------------------------------------------------
  // FORM
  // ---------------------------------------------------

  const [planName, setPlanName] =
    useState("");

  const [chiefComplaints, setChiefComplaints] =
    useState("");

  const [diagnosis, setDiagnosis] =
    useState("");

  const [treatmentObjectives, setTreatmentObjectives] =
    useState("");

  const [clinicalNotes, setClinicalNotes] =
    useState("");

  const [ayurvedicAssessment, setAyurvedicAssessment] =
    useState("");

  const [dietaryRecommendations, setDietaryRecommendations] =
    useState("");

  const [lifestyleRecommendations, setLifestyleRecommendations] =
    useState("");

  const [prescribedMedicines, setPrescribedMedicines] =
    useState<PrescribedMedicineItem[]>([]);

  const [startDate, setStartDate] =
    useState("");

  const [endDate, setEndDate] =
    useState("");

  // ---------------------------------------------------
  // TARGETED BODY REGIONS & MARMA POINTS
  // ---------------------------------------------------

  const [targetedBodyRegions, setTargetedBodyRegions] = useState<string[]>(
    location.state?.preselectedRegions || []
  );

  const [targetedMarmaPoints, setTargetedMarmaPoints] = useState<string[]>(
    location.state?.preselectedMarmas || []
  );

  // ---------------------------------------------------
  // DAY-WISE THERAPIES & CONFIGURATION
  // ---------------------------------------------------

  const [selectedDay, setSelectedDay] =
    useState(1);

  const [selectedTherapyId, setSelectedTherapyId] =
    useState("");

  const [selectedMasterIds, setSelectedMasterIds] =
    useState<string[]>([]);

  const [customDuration, setCustomDuration] =
    useState<string>("");

  const [frequencyMode, setFrequencyMode] =
    useState<FrequencyMode>("SINGLE_DAY");

  const [sessionCount, setSessionCount] =
    useState<number>(3);

  const [schedule, setSchedule] =
    useState<TherapyPlanItem[]>([]);

  // ---------------------------------------------------
  // SUBMIT
  // ---------------------------------------------------

  const isSubmittingRef = useRef(false);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  // ===================================================
  // LOAD EXISTING PLAN (EDIT MODE) OR RESET FOR CREATE
  // ===================================================

  useEffect(() => {
    if (!editPlanId) {
      const state = location.state as any;
      setPlanName(state?.planName || "");
      setChiefComplaints(state?.chiefComplaints || "");
      setDiagnosis(state?.diagnosis || "");
      setTreatmentObjectives("");
      setClinicalNotes("");
      setAyurvedicAssessment("");
      setDietaryRecommendations("");
      setLifestyleRecommendations("");
      setPrescribedMedicines([]);
      setStartDate("");
      setEndDate("");
      setTargetedBodyRegions(state?.preselectedRegions || []);
      setTargetedMarmaPoints(state?.preselectedMarmas || []);
      if (state?.preselectedTherapies && Array.isArray(state.preselectedTherapies)) {
        const items: TherapyPlanItem[] = state.preselectedTherapies.map((t: any, idx: number) => ({
          day: 1,
          therapyId: t.id || "th-" + Math.floor(100 + Math.random() * 900),
          therapyName: t.name || t.therapyName,
          durationMinutes: t.durationMinutes || 45,
          sequenceOrder: idx + 1,
        }));
        setSchedule(items);
      } else {
        setSchedule([]);
      }
      return;
    }

    const loadPlanForEdit = async () => {
      try {
        const plan = await getTherapyPlanById(editPlanId);
        if (plan) {
          setPlanName(plan.planName || "");
          setChiefComplaints(plan.chiefComplaints || "");
          setDiagnosis(plan.diagnosis || "");
          setTreatmentObjectives(plan.treatmentObjectives || "");
          setClinicalNotes(plan.clinicalNotes || "");
          setAyurvedicAssessment(plan.ayurvedicAssessment || "");
          setDietaryRecommendations(plan.dietaryRecommendations || "");
          setLifestyleRecommendations(plan.lifestyleRecommendations || "");
          setPrescribedMedicines(plan.prescribedMedicines || []);
          setStartDate(plan.startDate || "");
          setEndDate(plan.endDate || "");
          setSchedule(plan.therapies || []);
          setTargetedBodyRegions(plan.targetedBodyRegions || []);
          setTargetedMarmaPoints(plan.targetedMarmaPoints || []);
        }
      } catch (err) {
        console.error("Failed to load existing plan for editing:", err);
      }
    };

    loadPlanForEdit();
  }, [editPlanId, location.state]);

  // ===================================================
  // LOAD PATIENT
  // ===================================================

  useEffect(() => {
    if (!id) return;

    const loadPatient = async () => {
      try {
        setPatientLoading(true);

        const [patientData, doctorData] =
          await Promise.all([
            getPatientById(id),
            getMyDoctorProfile(),
          ]);

        setPatient(patientData);
        setDoctorId(doctorData.id);
      } catch (err) {
        console.error(
          "Failed to load patient:",
          err
        );

        setError(
          "Unable to load patient information."
        );
      } finally {
        setPatientLoading(false);
      }
    };

    loadPatient();
  }, [id]);

  // ===================================================
  // LOAD THERAPIES
  // ===================================================

  useEffect(() => {
    const loadTherapies = async () => {
      try {
        setTherapyLoading(true);

        const data =
          await getAllTherapies();

        setTherapies(
          data.filter(
            (therapy) => therapy.active
          )
        );
      } catch (err) {
        console.error(
          "Failed to load therapies:",
          err
        );

        setError(
          "Unable to load available therapies."
        );
      } finally {
        setTherapyLoading(false);
      }
    };

    loadTherapies();
  }, []);

  // ===================================================
  // CALCULATE NUMBER OF DAYS
  // ===================================================

  const numberOfDays = useMemo(() => {
    if (!startDate || !endDate) {
      return 0;
    }

    const start =
      new Date(`${startDate}T00:00:00`);

    const end =
      new Date(`${endDate}T00:00:00`);

    if (end < start) {
      return 0;
    }

    const difference =
      end.getTime() - start.getTime();

    return (
      Math.floor(
        difference /
        (1000 * 60 * 60 * 24)
      ) + 1
    );
  }, [startDate, endDate]);

  // ===================================================
  // ADD / REORDER / REMOVE THERAPY
  // ===================================================

  const resolveTargetDays = (): number[] => {
    if (numberOfDays <= 0) return [selectedDay];
    if (frequencyMode === "SINGLE_DAY") return [selectedDay];
    if (frequencyMode === "EVERY_DAY") {
      return Array.from({ length: numberOfDays }, (_, i) => i + 1);
    }
    if (frequencyMode === "ALTERNATE_DAYS") {
      const days: number[] = [];
      for (let d = selectedDay; d <= numberOfDays; d += 2) {
        days.push(d);
      }
      return days;
    }
    const count = Math.max(1, Math.min(sessionCount || 1, numberOfDays - selectedDay + 1));
    return Array.from({ length: count }, (_, i) => selectedDay + i);
  };

  const appendTherapiesToSchedule = (therapyIdsToAdd: string[]) => {
    const selectedList = therapyIdsToAdd
      .map((tid) => therapies.find((t) => t.id === tid))
      .filter((t): t is Therapy => Boolean(t));
    if (selectedList.length === 0) return;

    const targetDays = resolveTargetDays();
    const overrideMins = Number(customDuration);

    setSchedule((previous) => {
      const next = [...previous];
      for (const day of targetDays) {
        let dayCount = next.filter((item) => item.day === day).length;
        for (const therapy of selectedList) {
          dayCount += 1;
          next.push({
            day,
            therapyId: therapy.id,
            therapyName: therapy.name,
            durationMinutes:
              overrideMins > 0 && overrideMins < 1440
                ? overrideMins
                : therapy.durationMinutes,
            sequenceOrder: dayCount,
          });
        }
      }
      return next;
    });
  };

  const addTherapy = () => {
    if (!selectedTherapyId) return;
    appendTherapiesToSchedule([selectedTherapyId]);
    setSelectedTherapyId("");
  };

  const addSelectedMasterTherapies = () => {
    if (selectedMasterIds.length === 0) return;
    appendTherapiesToSchedule(selectedMasterIds);
    setSelectedMasterIds([]);
  };

  const toggleMasterTherapy = (therapyId: string) => {
    setSelectedMasterIds((prev) =>
      prev.includes(therapyId)
        ? prev.filter((item) => item !== therapyId)
        : [...prev, therapyId]
    );
  };

  const updateItemDuration = (indexToUpdate: number, minutes: number) => {
    if (Number.isNaN(minutes) || minutes <= 0 || minutes >= 1440) return;
    setSchedule((prev) =>
      prev.map((item, idx) =>
        idx === indexToUpdate ? { ...item, durationMinutes: minutes } : item
      )
    );
  };

  const recalculateDaySequence = (items: TherapyPlanItem[]): TherapyPlanItem[] =>
    items.map((item) => {
      const dayItems = items.filter((d) => d.day === item.day);
      return {
        ...item,
        sequenceOrder: dayItems.findIndex((d) => d === item) + 1,
      };
    });

  const moveTherapy = (indexToMove: number, direction: -1 | 1) => {
    setSchedule((previous) => {
      const targetItem = previous[indexToMove];
      if (!targetItem) return previous;
      const sameDayIndices = previous
        .map((item, idx) => ({ item, idx }))
        .filter((x) => x.item.day === targetItem.day)
        .map((x) => x.idx);
      const posInDay = sameDayIndices.indexOf(indexToMove);
      const swapPos = posInDay + direction;
      if (swapPos < 0 || swapPos >= sameDayIndices.length) return previous;

      const swapIdx = sameDayIndices[swapPos];
      const next = [...previous];
      const temp = next[indexToMove];
      next[indexToMove] = next[swapIdx];
      next[swapIdx] = temp;
      return recalculateDaySequence(next);
    });
  };

  const handleAddFromMarma = (therapyName: string) => {
    const existingForDay = schedule.filter((item) => item.day === selectedDay);
    const match = therapies.find(
      (item) =>
        item.name.toLowerCase().includes(therapyName.toLowerCase()) ||
        therapyName.toLowerCase().includes(item.name.toLowerCase())
    );

    const newItem: TherapyPlanItem = {
      day: selectedDay,
      therapyId: match ? match.id : "th-" + Math.floor(100 + Math.random() * 900),
      therapyName: match ? match.name : therapyName,
      durationMinutes: match ? match.durationMinutes : 45,
      sequenceOrder: existingForDay.length + 1,
    };

    setSchedule((prev) => [...prev, newItem]);
  };

  // ===================================================
  // REMOVE THERAPY
  // ===================================================

  const removeTherapy = (
    indexToRemove: number
  ) => {
    setSchedule((previous) =>
      recalculateDaySequence(
        previous.filter((_, index) => index !== indexToRemove)
      )
    );
  };

  // ===================================================
  // PRESCRIBED MEDICINES HELPERS
  // ===================================================

  const addMedicineRow = () => {
    setPrescribedMedicines((prev) => [
      ...prev,
      {
        medicineName: "",
        formulation: "",
        dosage: "",
        timing: "",
        durationDays: 14,
        instructions: "",
      },
    ]);
  };

  const updateMedicineRow = (
    index: number,
    field: keyof PrescribedMedicineItem,
    value: string | number
  ) => {
    setPrescribedMedicines((prev) =>
      prev.map((med, i) => (i === index ? { ...med, [field]: value } : med))
    );
  };

  const removeMedicineRow = (index: number) => {
    setPrescribedMedicines((prev) => prev.filter((_, i) => i !== index));
  };

  // ===================================================
  // SUBMIT PLAN
  // ===================================================

  const handleSubmit = async (
    event: React.FormEvent
  ) => {
    event.preventDefault();

    if (isSubmittingRef.current || saving) {
      return;
    }

    setError("");
    setSuccess("");

    if (!id) {
      setError(
        "Patient ID is missing."
      );
      return;
    }

    if (!planName.trim()) {
      setError(
        "Please enter a plan name."
      );
      return;
    }

    if (!startDate || !endDate) {
      setError(
        "Please select start and end dates."
      );
      return;
    }

    if (
      new Date(endDate) <
      new Date(startDate)
    ) {
      setError(
        "End date cannot be before start date."
      );
      return;
    }

    if (schedule.length === 0) {
      setError(
        "Please add at least one therapy."
      );
      return;
    }

    if (!doctorId) {
      setError(
        "Doctor information is missing. Please login again."
      );
      return;
    }

    const cleanedMedicines = prescribedMedicines.filter(
      (m) => m.medicineName && m.medicineName.trim().length > 0
    );

    const frequencyLabelMap: Record<FrequencyMode, string> = {
      SINGLE_DAY: "Day-wise Custom Schedule",
      EVERY_DAY: "Daily",
      ALTERNATE_DAYS: "Alternate Days",
      CUSTOM_SESSIONS: `Custom (${sessionCount} sessions)`,
    };

    const request: CreateTherapyPlanRequest = {
      patientId: id,
      doctorId,
      planName: planName.trim(),
      diagnosis: diagnosis.trim(),
      startDate,
      endDate,
      status: "PLANNED",
      therapies: schedule,
      targetedBodyRegions,
      targetedMarmaPoints,
      chiefComplaints: chiefComplaints.trim() || undefined,
      treatmentObjectives: treatmentObjectives.trim() || undefined,
      clinicalNotes: clinicalNotes.trim() || undefined,
      ayurvedicAssessment: ayurvedicAssessment.trim() || undefined,
      dietaryRecommendations: dietaryRecommendations.trim() || undefined,
      lifestyleRecommendations: lifestyleRecommendations.trim() || undefined,
      sessionFrequency: frequencyLabelMap[frequencyMode],
      prescribedMedicines: cleanedMedicines.length > 0 ? cleanedMedicines : undefined,
    };

    try {
      isSubmittingRef.current = true;
      setSaving(true);

      if (editPlanId) {
        await updateTherapyPlan(editPlanId, request);
      } else {
        await createTherapyPlan(request);
      }

      setSuccess(
        editPlanId ? "Therapy plan updated successfully." : "Therapy plan created successfully."
      );

      setTimeout(() => {
        navigate(`/doctor/patients/${id}`, {
          state: { activeTab: "therapies" },
        });
      }, 600);
    } catch (err: any) {
      console.error(
        "Failed to create therapy plan:",
        err
      );

      setError(
        err?.response?.data?.message ||
        "Unable to save therapy plan."
      );
    } finally {
      isSubmittingRef.current = false;
      setSaving(false);
    }
  };

  // ===================================================
  // LOADING
  // ===================================================

  if (patientLoading) {
    return (
      <div className="min-h-full bg-[#F1F0E8] p-8">
        <div className="flex min-h-[500px] items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#D8D2C3] border-t-[#1F3D2E]" />

            <p className="mt-4 text-sm text-[#665849]">
              Loading patient information...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ===================================================
  // PAGE
  // ===================================================

  return (
    <div className="min-h-full bg-[#F1F0E8] p-8">

      {/* =================================================
          BACK
          ================================================= */}

      <button
        type="button"
        onClick={() =>
          navigate(
            `/doctor/patients/${id}`
          )
        }
        className="mb-6 flex items-center gap-2 text-sm font-semibold text-[#315A46] transition hover:text-[#1F3D2E]"
      >
        <span>←</span>
        Back to Patient Record
      </button>

      {/* =================================================
          HEADER
          ================================================= */}

      <div className="mb-6">
        <h1 className="mt-2 text-3xl font-semibold text-[#173F32]">
          {editPlanId ? "Edit Therapy Plan & Body Mapping" : "Create Therapy Plan"}
        </h1>

        <p className="mt-2 text-[#665849]">
          Create a personalized Panchakarma
          therapy schedule for your patient.
        </p>
      </div>

      {/* =================================================
          PATIENT SUMMARY
          ================================================= */}

      {patient && (
        <div className="rounded-2xl border border-[#D8D2C3] bg-[#FFFDF8] p-6 shadow-sm">

          <div className="flex items-center gap-4">

            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#DDE7D6] font-bold text-[#315A46]">
              {patient.fullName
                ?.split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map(
                  (part) =>
                    part.charAt(0)
                )
                .join("")
                .toUpperCase()}
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6B7F4E]">
                Patient
              </p>

              <h2 className="mt-1 text-xl font-semibold text-[#173F32]">
                {patient.fullName}
              </h2>

              <p className="mt-1 text-sm text-[#665849]">
                {patient.age ?? "—"} years
                <span className="mx-2 text-[#B5AEA1]">
                  •
                </span>
                {patient.gender || "—"}
              </p>
            </div>

          </div>

        </div>
      )}

      {/* =================================================
          FORM
          ================================================= */}

      <form
        onSubmit={handleSubmit}
        className="mt-6"
      >

        {/* =================================================
            PLAN DETAILS
            ================================================= */}

        <section className="rounded-2xl border border-[#D8D2C3] bg-[#FFFDF8] shadow-sm">

          <div className="border-b border-[#DDD7C9] px-6 py-5">
            <h2 className="text-lg font-semibold text-[#173F32]">
              Plan Details
            </h2>

            <p className="mt-1 text-sm text-[#766F63]">
              Define the overall treatment plan.
            </p>
          </div>

          <div className="grid gap-5 p-6 md:grid-cols-2">

            {/* PLAN NAME */}

            <div className="md:col-span-2">
              <label className="text-sm font-semibold text-[#4E463D]">
                Plan Name
              </label>

              <input
                type="text"
                value={planName}
                onChange={(event) =>
                  setPlanName(
                    event.target.value
                  )
                }
                placeholder="e.g. Panchakarma Wellness Plan"
                className="mt-2 w-full rounded-xl border border-[#CFC8B9] bg-[#FAF9F5] px-4 py-3 text-sm text-[#173F32] outline-none transition placeholder:text-[#9A9185] focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
              />
            </div>

            {/* CHIEF COMPLAINTS */}

            <div className="md:col-span-2">
              <label className="text-sm font-semibold text-[#4E463D]">
                Chief Complaints
              </label>

              <textarea
                value={chiefComplaints}
                onChange={(event) =>
                  setChiefComplaints(event.target.value)
                }
                rows={2}
                placeholder="Enter presenting symptoms and primary complaints..."
                className="mt-2 w-full resize-none rounded-xl border border-[#CFC8B9] bg-[#FAF9F5] px-4 py-3 text-sm text-[#173F32] outline-none transition placeholder:text-[#9A9185] focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
              />
            </div>

            {/* DIAGNOSIS */}

            <div className="md:col-span-2">
              <label className="text-sm font-semibold text-[#4E463D]">
                Diagnosis
              </label>

              <textarea
                value={diagnosis}
                onChange={(event) =>
                  setDiagnosis(
                    event.target.value
                  )
                }
                rows={2}
                placeholder="Enter primary clinical / Ayurvedic diagnosis..."
                className="mt-2 w-full resize-none rounded-xl border border-[#CFC8B9] bg-[#FAF9F5] px-4 py-3 text-sm text-[#173F32] outline-none transition placeholder:text-[#9A9185] focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
              />
            </div>

            {/* TREATMENT OBJECTIVES */}

            <div>
              <label className="text-sm font-semibold text-[#4E463D]">
                Treatment Objectives
              </label>

              <textarea
                value={treatmentObjectives}
                onChange={(event) =>
                  setTreatmentObjectives(event.target.value)
                }
                rows={2}
                placeholder="e.g. Deepana-Pachana, Vata pacification, joint mobility..."
                className="mt-2 w-full resize-none rounded-xl border border-[#CFC8B9] bg-[#FAF9F5] px-4 py-3 text-sm text-[#173F32] outline-none transition placeholder:text-[#9A9185] focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
              />
            </div>

            {/* CLINICAL NOTES */}

            <div>
              <label className="text-sm font-semibold text-[#4E463D]">
                Clinical Notes
              </label>

              <textarea
                value={clinicalNotes}
                onChange={(event) =>
                  setClinicalNotes(event.target.value)
                }
                rows={2}
                placeholder="Additional physician notes or precautions..."
                className="mt-2 w-full resize-none rounded-xl border border-[#CFC8B9] bg-[#FAF9F5] px-4 py-3 text-sm text-[#173F32] outline-none transition placeholder:text-[#9A9185] focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
              />
            </div>

            {/* START DATE */}

            <div>
              <label className="text-sm font-semibold text-[#4E463D]">
                Start Date
              </label>

              <input
                type="date"
                value={startDate}
                onChange={(event) =>
                  setStartDate(
                    event.target.value
                  )
                }
                className="mt-2 w-full rounded-xl border border-[#CFC8B9] bg-[#FAF9F5] px-4 py-3 text-sm text-[#173F32] outline-none focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
              />
            </div>

            {/* END DATE */}

            <div>
              <label className="text-sm font-semibold text-[#4E463D]">
                End Date
              </label>

              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) =>
                  setEndDate(
                    event.target.value
                  )
                }
                className="mt-2 w-full rounded-xl border border-[#CFC8B9] bg-[#FAF9F5] px-4 py-3 text-sm text-[#173F32] outline-none focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
              />
            </div>

          </div>

        </section>

        {/* =================================================
            AYURVEDIC ASSESSMENT
            ================================================= */}

        <section className="mt-6 rounded-2xl border border-[#D8D2C3] bg-[#FFFDF8] shadow-sm">
          <div className="border-b border-[#DDD7C9] px-6 py-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6B7F4E]">
              Dosha &amp; Rogi Pariksha
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[#173F32]">
              Ayurvedic Assessment
            </h2>
            <p className="mt-1 text-sm text-[#766F63]">
              Document Prakriti, Vikriti, Agni, Ama, Koshtha, and Nadi observations guiding therapy selection.
            </p>
          </div>
          <div className="p-6">
            <textarea
              value={ayurvedicAssessment}
              onChange={(event) => setAyurvedicAssessment(event.target.value)}
              rows={3}
              placeholder="e.g. Prakriti: Vata-Pitta | Vikriti: Vata aggravation | Agni: Vishamagni | Ama: Nirama..."
              className="w-full resize-none rounded-xl border border-[#CFC8B9] bg-[#FAF9F5] px-4 py-3 text-sm text-[#173F32] outline-none transition placeholder:text-[#9A9185] focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
            />
          </div>
        </section>

        {/* =================================================
            INTERACTIVE ANATOMICAL BODY & MARMA MAP
            ================================================= */}
        <section className="mt-6">
          <BodyMapSelector
            initialSelectedRegions={targetedBodyRegions}
            initialSelectedMarmas={targetedMarmaPoints}
            onSelectRegion={(reg) => {
              if (!targetedBodyRegions.includes(reg.id)) {
                setTargetedBodyRegions((prev) => [...prev, reg.id]);
              }
            }}
            onConfirmSelection={({ selectedRegions, selectedMarmas, confirmedTherapies }) => {
              setTargetedBodyRegions(selectedRegions);
              setTargetedMarmaPoints(selectedMarmas);
              confirmedTherapies.forEach((t) => {
                handleAddFromMarma(t.name);
              });
            }}
            onAddTherapyToPlan={handleAddFromMarma}
          />
        </section>

        {/* =================================================
            THERAPY SCHEDULE
            ================================================= */}

        <section className="mt-6 rounded-2xl border border-[#D8D2C3] bg-[#FFFDF8] shadow-sm">

          <div className="border-b border-[#DDD7C9] px-6 py-5">

            <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6B7F4E]">
                  Treatment Schedule
                </p>

                <h2 className="mt-1 text-xl font-semibold text-[#173F32]">
                  Therapy Schedule
                </h2>

                <p className="mt-1 text-sm text-[#766F63]">
                  Add therapies to each treatment day.
                </p>
              </div>

              {numberOfDays > 0 && (
                <div className="rounded-xl bg-[#EAF0E3] px-4 py-2 text-sm font-medium text-[#315A46]">
                  {numberOfDays} treatment{" "}
                  {numberOfDays === 1
                    ? "day"
                    : "days"}
                </div>
              )}

            </div>

          </div>

          <div className="p-6">

            {/* NO DATES */}

            {numberOfDays === 0 && (
              <div className="rounded-xl border border-dashed border-[#D1CBBD] bg-[#F8F6F0] px-6 py-10 text-center">

                <p className="font-medium text-[#665849]">
                  Select start and end dates
                </p>

                <p className="mt-1 text-sm text-[#91897C]">
                  Treatment days will become available
                  after selecting the plan dates.
                </p>

              </div>
            )}

            {/* DAY SELECTOR */}

            {numberOfDays > 0 && (
              <>

                <div className="flex flex-wrap gap-2">

                  {Array.from(
                    { length: numberOfDays },
                    (_, index) => {
                      const day =
                        index + 1;

                      const active =
                        selectedDay === day;

                      const dayCount =
                        schedule.filter(
                          (item) =>
                            item.day === day
                        ).length;

                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() =>
                            setSelectedDay(
                              day
                            )
                          }
                          className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${active
                              ? "bg-[#1F3D2E] text-white"
                              : "border border-[#D5D0C4] bg-[#FAF9F5] text-[#4E463D] hover:border-[#9EAA8F] hover:bg-[#EEF2E8]"
                            }`}
                        >
                          Day {day}

                          {dayCount > 0 && (
                            <span className="ml-2 opacity-70">
                              {dayCount}
                            </span>
                          )}
                        </button>
                      );
                    }
                  )}

                </div>

                {/* ADD THERAPY (SINGLE OR MULTI-SELECT WITH DURATION & FREQUENCY) */}

                <div className="mt-6 rounded-2xl border border-[#D5DCCB] bg-[#F1F4EC] p-5 space-y-5">
                  <div className="grid gap-4 md:grid-cols-3">
                    <div>
                      <label className="text-xs font-semibold uppercase tracking-wider text-[#315A46]">
                        Frequency / Sessions
                      </label>
                      <select
                        value={frequencyMode}
                        onChange={(e) => setFrequencyMode(e.target.value as FrequencyMode)}
                        className="mt-2 w-full rounded-xl border border-[#C6CFBB] bg-white px-3 py-2.5 text-sm text-[#173F32] outline-none focus:border-[#6B7F4E]"
                      >
                        <option value="SINGLE_DAY">Day {selectedDay} Only</option>
                        <option value="EVERY_DAY">Every Day (Days 1–{numberOfDays})</option>
                        <option value="ALTERNATE_DAYS">Alternate Days (from Day {selectedDay})</option>
                        <option value="CUSTOM_SESSIONS">Custom Session Count (from Day {selectedDay})</option>
                      </select>
                    </div>

                    {frequencyMode === "CUSTOM_SESSIONS" && (
                      <div>
                        <label className="text-xs font-semibold uppercase tracking-wider text-[#315A46]">
                          Number of Sessions
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, numberOfDays - selectedDay + 1)}
                          value={sessionCount}
                          onChange={(e) => setSessionCount(Math.max(1, Number(e.target.value) || 1))}
                          className="mt-2 w-full rounded-xl border border-[#C6CFBB] bg-white px-3 py-2.5 text-sm text-[#173F32] outline-none focus:border-[#6B7F4E]"
                        />
                      </div>
                    )}

                    <div>
                      <label className="text-xs font-semibold uppercase tracking-wider text-[#315A46]">
                        Duration Override (min, optional)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={1439}
                        value={customDuration}
                        onChange={(e) => setCustomDuration(e.target.value)}
                        placeholder="Default from Therapy Master"
                        className="mt-2 w-full rounded-xl border border-[#C6CFBB] bg-white px-3 py-2.5 text-sm text-[#173F32] outline-none placeholder:text-[#9A9185] focus:border-[#6B7F4E]"
                      />
                    </div>
                  </div>

                  {/* Multi-select Therapy Master pills */}
                  {!therapyLoading && therapies.length > 0 && (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-semibold uppercase tracking-wider text-[#315A46]">
                          Multi-Select Therapies from Therapy Master
                        </label>
                        <button
                          type="button"
                          onClick={addSelectedMasterTherapies}
                          disabled={selectedMasterIds.length === 0}
                          className="rounded-lg bg-[#1F3D2E] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#315A46] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          + Add Selected ({selectedMasterIds.length})
                        </button>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {therapies.map((therapy) => {
                          const checked = selectedMasterIds.includes(therapy.id);
                          return (
                            <button
                              key={therapy.id}
                              type="button"
                              onClick={() => toggleMasterTherapy(therapy.id)}
                              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                                checked
                                  ? "border-[#1F3D2E] bg-[#1F3D2E] text-white shadow-sm"
                                  : "border-[#C6CFBB] bg-white text-[#173F32] hover:bg-[#EAF0E3]"
                              }`}
                            >
                              {checked ? "✓ " : ""}{therapy.name} ({therapy.durationMinutes}m)
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Quick single select */}
                  <div className="flex flex-col gap-4 md:flex-row md:items-end border-t border-[#DDE4D3] pt-4">

                    <div className="flex-1">
                      <label className="text-sm font-semibold text-[#315A46]">
                        Or Add Single Therapy to Day{" "}
                        {selectedDay}
                      </label>

                      <select
                        value={
                          selectedTherapyId
                        }
                        disabled={
                          therapyLoading
                        }
                        onChange={(event) =>
                          setSelectedTherapyId(
                            event.target.value
                          )
                        }
                        className="mt-2 w-full rounded-xl border border-[#C6CFBB] bg-white px-4 py-3 text-sm text-[#173F32] outline-none focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
                      >
                        <option value="">
                          {therapyLoading
                            ? "Loading therapies..."
                            : therapies.length ===
                              0
                              ? "No therapies available"
                              : "Select a therapy"}
                        </option>

                        {therapies.map(
                          (therapy) => (
                            <option
                              key={
                                therapy.id
                              }
                              value={
                                therapy.id
                              }
                            >
                              {therapy.name} —{" "}
                              {
                                therapy.durationMinutes
                              }{" "}
                              min
                            </option>
                          )
                        )}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={
                        addTherapy
                      }
                      disabled={
                        !selectedTherapyId ||
                        therapyLoading
                      }
                      className="rounded-xl bg-[#1F3D2E] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#315A46] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      + Add Therapy
                    </button>

                  </div>

                </div>

                {/* CURRENT DAY */}

                <div className="mt-6">

                  <div className="mb-4 flex items-center justify-between">

                    <div>
                      <h3 className="text-lg font-semibold text-[#173F32]">
                        Day {selectedDay}
                      </h3>

                      <p className="text-sm text-[#766F63]">
                        Therapies scheduled for this day (sequence &amp; duration configurable).
                      </p>
                    </div>

                    <span className="text-sm font-medium text-[#6B7F4E]">
                      {
                        schedule.filter(
                          (item) =>
                            item.day ===
                            selectedDay
                        ).length
                      }{" "}
                      scheduled
                    </span>

                  </div>

                  <div className="space-y-3">

                    {schedule
                      .map(
                        (
                          item,
                          originalIndex
                        ) => ({
                          item,
                          originalIndex,
                        })
                      )
                      .filter(
                        ({ item }) =>
                          item.day ===
                          selectedDay
                      )
                      .map(
                        ({
                          item,
                          originalIndex,
                        }, dayPos, dayList) => (
                          <div
                            key={`${item.day}-${item.therapyId}-${originalIndex}`}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD7C9] bg-[#FAF9F5] p-4"
                          >

                            <div className="flex items-center gap-4">

                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#DDE7D6] text-sm font-bold text-[#315A46]">
                                {
                                  item.sequenceOrder
                                }
                              </div>

                              <div>
                                <p className="font-semibold text-[#173F32]">
                                  {
                                    item.therapyName
                                  }
                                </p>

                                <div className="mt-1 flex items-center gap-2 text-xs text-[#766F63]">
                                  <label>Duration (min):</label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={1439}
                                    value={item.durationMinutes}
                                    onChange={(e) =>
                                      updateItemDuration(
                                        originalIndex,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-20 rounded-lg border border-[#CFC8B9] bg-white px-2 py-1 text-xs font-semibold text-[#173F32] outline-none focus:border-[#6B7F4E]"
                                  />
                                </div>
                              </div>

                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={dayPos === 0}
                                onClick={() => moveTherapy(originalIndex, -1)}
                                title="Move earlier in sequence"
                                className="rounded-lg border border-[#DDD7C9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#4E463D] transition hover:bg-[#EEF2E8] disabled:opacity-35"
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                disabled={dayPos === dayList.length - 1}
                                onClick={() => moveTherapy(originalIndex, 1)}
                                title="Move later in sequence"
                                className="rounded-lg border border-[#DDD7C9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#4E463D] transition hover:bg-[#EEF2E8] disabled:opacity-35"
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  removeTherapy(
                                    originalIndex
                                  )
                                }
                                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#9A594E] transition hover:bg-[#F5E8E4]"
                              >
                                Remove
                              </button>
                            </div>

                          </div>
                        )
                      )}

                    {schedule.filter(
                      (item) =>
                        item.day ===
                        selectedDay
                    ).length === 0 && (
                        <div className="rounded-xl border border-dashed border-[#D1CBBD] bg-[#F8F6F0] px-5 py-8 text-center">

                          <p className="font-medium text-[#665849]">
                            No therapies added
                          </p>

                          <p className="mt-1 text-sm text-[#91897C]">
                            Select a therapy above to
                            add it to this day.
                          </p>

                        </div>
                      )}

                  </div>

                </div>

              </>
            )}

          </div>

        </section>

        {/* =================================================
            DIETARY, LIFESTYLE & MEDICINES
            ================================================= */}

        <section className="mt-6 rounded-2xl border border-[#D8D2C3] bg-[#FFFDF8] shadow-sm">
          <div className="border-b border-[#DDD7C9] px-6 py-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6B7F4E]">
              Pathya, Vihara &amp; Shamana Aushadhi
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[#173F32]">
              Dietary, Lifestyle &amp; Medicine Recommendations
            </h2>
            <p className="mt-1 text-sm text-[#766F63]">
              Specify supportive Pathya diet, Dinacharya lifestyle guidance, and prescribed medicines where applicable.
            </p>
          </div>

          <div className="grid gap-5 p-6 md:grid-cols-2">
            <div>
              <label className="text-sm font-semibold text-[#4E463D]">
                Dietary Recommendations
              </label>
              <textarea
                value={dietaryRecommendations}
                onChange={(e) => setDietaryRecommendations(e.target.value)}
                rows={3}
                placeholder="e.g. Warm freshly cooked light meals, avoid cold/fermented foods..."
                className="mt-2 w-full resize-none rounded-xl border border-[#CFC8B9] bg-[#FAF9F5] px-4 py-3 text-sm text-[#173F32] outline-none placeholder:text-[#9A9185] focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
              />
            </div>

            <div>
              <label className="text-sm font-semibold text-[#4E463D]">
                Lifestyle Recommendations
              </label>
              <textarea
                value={lifestyleRecommendations}
                onChange={(e) => setLifestyleRecommendations(e.target.value)}
                rows={3}
                placeholder="e.g. Rest 30m post therapy, avoid daytime sleep & cold breeze..."
                className="mt-2 w-full resize-none rounded-xl border border-[#CFC8B9] bg-[#FAF9F5] px-4 py-3 text-sm text-[#173F32] outline-none placeholder:text-[#9A9185] focus:border-[#6B7F4E] focus:ring-2 focus:ring-[#DDE7D6]"
              />
            </div>

            <div className="md:col-span-2 border-t border-[#ECEFE6] pt-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-[#4E463D]">
                  Prescribed Medicines (Optional)
                </label>
                <button
                  type="button"
                  onClick={addMedicineRow}
                  className="rounded-lg border border-[#C6CFBB] bg-[#F1F4EC] px-3 py-1.5 text-xs font-semibold text-[#1F3D2E] transition hover:bg-[#E4EAD9]"
                >
                  + Add Medicine
                </button>
              </div>

              {prescribedMedicines.length === 0 ? (
                <p className="mt-2 text-xs italic text-[#91897C]">
                  No medicines added. Click &ldquo;+ Add Medicine&rdquo; if supportive oral formulations are needed.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {prescribedMedicines.map((med, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2.5 rounded-xl border border-[#DDD7C9] bg-[#FAF9F5] p-3.5 sm:grid-cols-6"
                    >
                      <input
                        type="text"
                        placeholder="Medicine Name *"
                        value={med.medicineName}
                        onChange={(e) => updateMedicineRow(idx, "medicineName", e.target.value)}
                        className="rounded-lg border border-[#CFC8B9] bg-white px-3 py-2 text-xs text-[#173F32] outline-none focus:border-[#6B7F4E]"
                      />
                      <input
                        type="text"
                        placeholder="Formulation (e.g. Kashayam)"
                        value={med.formulation || ""}
                        onChange={(e) => updateMedicineRow(idx, "formulation", e.target.value)}
                        className="rounded-lg border border-[#CFC8B9] bg-white px-3 py-2 text-xs text-[#173F32] outline-none focus:border-[#6B7F4E]"
                      />
                      <input
                        type="text"
                        placeholder="Dosage (e.g. 15 ml)"
                        value={med.dosage}
                        onChange={(e) => updateMedicineRow(idx, "dosage", e.target.value)}
                        className="rounded-lg border border-[#CFC8B9] bg-white px-3 py-2 text-xs text-[#173F32] outline-none focus:border-[#6B7F4E]"
                      />
                      <input
                        type="text"
                        placeholder="Timing (e.g. After food)"
                        value={med.timing}
                        onChange={(e) => updateMedicineRow(idx, "timing", e.target.value)}
                        className="rounded-lg border border-[#CFC8B9] bg-white px-3 py-2 text-xs text-[#173F32] outline-none focus:border-[#6B7F4E]"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="Days"
                        value={med.durationDays ?? 14}
                        onChange={(e) =>
                          updateMedicineRow(idx, "durationDays", Number(e.target.value) || 1)
                        }
                        className="rounded-lg border border-[#CFC8B9] bg-white px-3 py-2 text-xs text-[#173F32] outline-none focus:border-[#6B7F4E]"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Instructions"
                          value={med.instructions || ""}
                          onChange={(e) => updateMedicineRow(idx, "instructions", e.target.value)}
                          className="w-full rounded-lg border border-[#CFC8B9] bg-white px-3 py-2 text-xs text-[#173F32] outline-none focus:border-[#6B7F4E]"
                        />
                        <button
                          type="button"
                          onClick={() => removeMedicineRow(idx)}
                          className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#9A594E] hover:bg-[#F5E8E4]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* =================================================
            MESSAGES
            ================================================= */}

        {error && (
          <div className="mt-6 rounded-xl border border-[#E4C5BE] bg-[#FBEFEC] px-5 py-4 text-sm font-medium text-[#8B453B]">
            {error}
          </div>
        )}

        {success && (
          <div className="mt-6 rounded-xl border border-[#C7D7BD] bg-[#EAF2E5] px-5 py-4 text-sm font-medium text-[#315A46]">
            {success}
          </div>
        )}

        {/* =================================================
            ACTIONS
            ================================================= */}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">

          <button
            type="button"
            onClick={() =>
              navigate(
                `/doctor/patients/${id}`
              )
            }
            className="rounded-xl border border-[#C6C1B5] bg-[#FAF9F5] px-5 py-3 text-sm font-semibold text-[#4E463D] transition hover:bg-[#F1EEE6]"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={
              saving ||
              therapyLoading
            }
            className="rounded-xl bg-[#1F3D2E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#315A46] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? editPlanId ? "Updating Plan..." : "Creating Plan..."
              : editPlanId ? "Update Therapy Plan →" : "Create Therapy Plan →"}
          </button>

        </div>

      </form>

    </div>
  );
}

export default DoctorTherapyPlanPage;
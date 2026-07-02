import { useState, useEffect, useMemo, useCallback } from "react";

interface Timeslot {
  start_time: string;
  end_time: string;
}

interface BookingCalendarProps {
  timeslotsApi: string;
  appointmentsApi: string;
  texts: {
    step1Title: string;
    step1Subtitle: string;
    step2Title: string;
    step2Subtitle: string;
    step3Title: string;
    step3Subtitle: string;
    selectTimeLabel: string;
    modifyTimeLabel: string;
    selectedDateLabel: string;
    selectedTimeLabel: string;
    customerNameLabel: string;
    customerPhoneLabel: string;
    notesLabel: string;
    submitLabel: string;
    backLabel: string;
    successMessage: string;
    noSlotsMessage: string;
    prevMonthLabel: string;
    nextMonthLabel: string;
  };
  containerStyle?: React.CSSProperties;
}

type Step = 0 | 1 | 2;

export function BookingCalendar({
  timeslotsApi,
  appointmentsApi,
  texts,
  containerStyle,
}: BookingCalendarProps) {
  const [currentStep, setCurrentStep] = useState<Step>(0);
  const [timeslots, setTimeslots] = useState<Timeslot[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<Timeslot | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date());
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [formData, setFormData] = useState({
    customer_name: "",
    customer_phone: "",
    notes: "",
  });

  // Extract date from timeslot string (YYYY-MM-DD)
  const extractDate = useCallback((startTime: string): string => {
    return startTime.split(" ")[0];
  }, []);

  // Extract time from timeslot string (HH:mm)
  const extractTime = useCallback((timeStr: string): string => {
    return timeStr.split(" ")[1].substring(0, 5);
  }, []);

  // Get unique dates from timeslots
  const availableDates = useMemo(() => {
    const dates = new Set<string>();
    timeslots.forEach((slot) => {
      dates.add(extractDate(slot.start_time));
    });
    return Array.from(dates).sort();
  }, [timeslots, extractDate]);

  // Get timeslots for a specific date
  const getTimeslotsForDate = useCallback(
    (date: string): Timeslot[] => {
      return timeslots.filter((slot) => extractDate(slot.start_time) === date);
    },
    [timeslots, extractDate]
  );

  // Find closest available date to today
  const findClosestAvailableDate = useCallback((): string | null => {
    if (availableDates.length === 0) return null;

    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    // Find first date >= today
    const futureOrToday = availableDates.find((date) => date >= todayStr);
    if (futureOrToday) return futureOrToday;

    // If all dates are before today, return the latest one
    return availableDates[availableDates.length - 1];
  }, [availableDates]);

  // Fetch timeslots
  const fetchTimeslots = useCallback(async () => {
    if (!timeslotsApi) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const response = await fetch(timeslotsApi);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setTimeslots(Array.isArray(data) ? data : []);
    } catch (error) {
      // API not configured or unavailable — silently show "no slots" state
      setTimeslots([]);
    } finally {
      setIsLoading(false);
    }
  }, [timeslotsApi]);

  // Initial load
  useEffect(() => {
    fetchTimeslots();
  }, [fetchTimeslots]);

  // Auto-select closest date and set calendar month when timeslots load
  useEffect(() => {
    if (availableDates.length > 0 && !selectedDate) {
      const closestDate = findClosestAvailableDate();
      if (closestDate) {
        setSelectedDate(closestDate);
        const [year, month] = closestDate.split("-").map(Number);
        setCalendarMonth(new Date(year, month - 1, 1));
      }
    }
  }, [availableDates, selectedDate, findClosestAvailableDate]);

  // Update calendar month if current month has no availability
  useEffect(() => {
    if (availableDates.length === 0) return;

    const currentMonthStr = calendarMonth.toISOString().slice(0, 7);
    const hasAvailabilityInMonth = availableDates.some((date) =>
      date.startsWith(currentMonthStr)
    );

    if (!hasAvailabilityInMonth) {
      const closestDate = findClosestAvailableDate();
      if (closestDate) {
        const [year, month] = closestDate.split("-").map(Number);
        setCalendarMonth(new Date(year, month - 1, 1));
      }
    }
  }, [availableDates, calendarMonth, findClosestAvailableDate]);

  // Calendar navigation
  const goToPrevMonth = () => {
    setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  // Generate calendar days
  const generateCalendarDays = (): (Date | null)[] => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days: (Date | null)[] = [];

    // Empty cells for days before the first of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }

    // Days of the month
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(year, month, i));
    }

    return days;
  };

  // Check if a date has available timeslots
  const isDateAvailable = (date: Date): boolean => {
    const dateStr = date.toISOString().split("T")[0];
    return availableDates.includes(dateStr);
  };

  // Check if a date is selected
  const isDateSelected = (date: Date): boolean => {
    const dateStr = date.toISOString().split("T")[0];
    return dateStr === selectedDate;
  };

  // Handle date selection
  const handleDateSelect = (date: Date) => {
    const dateStr = date.toISOString().split("T")[0];
    if (isDateAvailable(date)) {
      setSelectedDate(dateStr);
      setSelectedSlot(null);
      setCurrentStep(1);
    }
  };

  // Handle time slot selection
  const handleSlotSelect = (slot: Timeslot) => {
    setSelectedSlot(slot);
    setCurrentStep(2);
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;

    setIsSubmitting(true);
    try {
      const payload = {
        customer_name: formData.customer_name,
        customer_phone: formData.customer_phone,
        start_time: selectedSlot.start_time,
        end_time: selectedSlot.end_time,
        notes: formData.notes,
      };

      const response = await fetch(appointmentsApi, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        setSubmitSuccess(true);
        // Reset form
        setFormData({ customer_name: "", customer_phone: "", notes: "" });
        setSelectedDate("");
        setSelectedSlot(null);
        setCurrentStep(0);
        // Re-fetch timeslots to update availability
        await fetchTimeslots();

        // Clear success message after 3 seconds
        setTimeout(() => setSubmitSuccess(false), 3000);
      }
    } catch (error) {
      console.error("Failed to submit appointment:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle back navigation
  const handleBack = () => {
    if (currentStep === 2) {
      setCurrentStep(1);
    } else if (currentStep === 1) {
      setCurrentStep(0);
    }
  };

  // Handle modify time
  const handleModifyTime = () => {
    setCurrentStep(0);
  };

  const calendarDays = generateCalendarDays();
  const currentSlots = selectedDate ? getTimeslotsForDate(selectedDate) : [];

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div
      className="w-full max-w-md mx-auto bg-white rounded-xl shadow-lg overflow-hidden"
      style={containerStyle}
    >
      {/* Success Message */}
      {submitSuccess && (
        <div className="bg-[var(--color-success)]/8 border-b border-[var(--color-success)]/20 p-4">
          <div className="flex items-center gap-2 text-[var(--color-success)]">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="text-sm font-medium">{texts.successMessage}</span>
          </div>
        </div>
      )}

      {/* Step 0: Date Selection */}
      {currentStep === 0 && (
        <div className="p-6">
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              {texts.step1Title}
            </h3>
            <p className="text-sm text-gray-500">{texts.step1Subtitle}</p>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-2 border-gray-200 border-t-orange-500 rounded-full animate-spin" />
            </div>
          ) : availableDates.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              {texts.noSlotsMessage}
            </div>
          ) : (
            <>
              {/* Calendar Header */}
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={goToPrevMonth}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                  aria-label={texts.prevMonthLabel}
                >
                  <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <span className="text-base font-semibold text-gray-900">
                  {monthNames[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                </span>
                <button
                  onClick={goToNextMonth}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                  aria-label={texts.nextMonthLabel}
                >
                  <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>

              {/* Day Headers */}
              <div className="grid grid-cols-7 gap-1 mb-2">
                {dayNames.map((day) => (
                  <div key={day} className="text-center text-xs font-medium text-gray-400 py-2">
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1">
                {calendarDays.map((day, index) => {
                  if (!day) {
                    return <div key={`empty-${index}`} className="aspect-square" />;
                  }

                  const available = isDateAvailable(day);
                  const selected = isDateSelected(day);

                  return (
                    <button
                      key={day.toISOString()}
                      onClick={() => handleDateSelect(day)}
                      disabled={!available}
                      className={`
                        aspect-square flex items-center justify-center text-sm rounded-lg transition-all cursor-pointer
                        ${selected
                          ? "bg-[var(--color-warning)] text-white font-semibold"
                          : available
                          ? "bg-[var(--color-warning)]/8 text-[var(--color-warning)] hover:bg-[var(--color-warning)]/15 font-medium"
                          : "text-gray-300 cursor-not-allowed"
                        }
                      `}
                    >
                      {day.getDate()}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Step 1: Time Slot Selection */}
      {currentStep === 1 && (
        <div className="p-6">
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              {texts.step2Title}
            </h3>
            <p className="text-sm text-gray-500">{texts.step2Subtitle}</p>
          </div>

          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <span className="text-sm text-gray-500">{texts.selectedDateLabel}</span>
            <p className="text-base font-semibold text-gray-900">{selectedDate}</p>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {currentSlots.map((slot, index) => (
              <button
                key={index}
                onClick={() => handleSlotSelect(slot)}
                className="w-full p-3 text-left border border-[var(--color-border)] rounded-lg hover:border-[var(--color-warning)] hover:bg-[var(--color-warning)]/5 transition-all cursor-pointer"
              >
                <span className="text-sm font-medium text-gray-900">
                  {extractTime(slot.start_time)} - {extractTime(slot.end_time)}
                </span>
              </button>
            ))}
          </div>

          <button
            onClick={handleBack}
            className="mt-4 w-full py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors cursor-pointer"
          >
            {texts.backLabel}
          </button>
        </div>
      )}

      {/* Step 2: Review & Form */}
      {currentStep === 2 && selectedSlot && (
        <div className="p-6">
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              {texts.step3Title}
            </h3>
            <p className="text-sm text-gray-500">{texts.step3Subtitle}</p>
          </div>

          {/* Review Section */}
          <div className="mb-6 p-4 bg-[var(--color-warning)]/8 rounded-lg border border-[var(--color-warning)]/15">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-gray-700">{texts.selectTimeLabel}</span>
              <button
                onClick={handleModifyTime}
                className="text-sm text-[var(--color-warning)] hover:text-[var(--color-warning)] font-medium cursor-pointer"
              >
                {texts.modifyTimeLabel}
              </button>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-gray-600">
                <span className="font-medium">{texts.selectedDateLabel}:</span>{" "}
                {extractDate(selectedSlot.start_time)}
              </p>
              <p className="text-sm text-gray-600">
                <span className="font-medium">{texts.selectedTimeLabel}:</span>{" "}
                {extractTime(selectedSlot.start_time)} - {extractTime(selectedSlot.end_time)}
              </p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {texts.customerNameLabel}
              </label>
              <input
                type="text"
                required
                value={formData.customer_name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, customer_name: e.target.value }))
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
                placeholder="Enter your name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {texts.customerPhoneLabel}
              </label>
              <input
                type="tel"
                required
                value={formData.customer_phone}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, customer_phone: e.target.value }))
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
                placeholder="Enter your phone number"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {texts.notesLabel}
              </label>
              <textarea
                value={formData.notes}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, notes: e.target.value }))
                }
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm resize-none"
                placeholder="Any additional information..."
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={handleBack}
                className="flex-1 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer text-sm font-medium"
              >
                {texts.backLabel}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-2.5 bg-[var(--color-warning)] text-white rounded-lg hover:bg-[var(--color-warning)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer text-sm font-medium"
              >
                {isSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Submitting...
                  </span>
                ) : (
                  texts.submitLabel
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
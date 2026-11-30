'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  CalendarDays,
  Truck,
  MapPin,
  Clock,
  Plus,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Filter,
  User,
  Key,
  Wrench,
  Search,
  ExternalLink,
  Smartphone,
  Sparkles,
  ArrowRight,
  X,
  Phone,
  PhoneCall,
  Flame,
  Loader2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Users,
  Eye,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface Technician {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: { name: string; slug: string };
  skills?: string[];
  certifications?: string[];
  experienceLevel?: string;
}

interface CustomerOption {
  id: string;
  name: string;
  companyName?: string;
  customerType?: string;
  phone: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  gateCode?: string;
  equipments: { id: string; name: string; brand: string; modelNumber?: string; serialNumber?: string }[];
}

interface Job {
  id: string;
  jobNumber?: string;
  customerId: string;
  equipmentId?: string;
  technicianId?: string;
  title: string;
  status: 'UNSCHEDULED' | 'SCHEDULED' | 'DISPATCHED' | 'EN_ROUTE' | 'ON_SITE' | 'COMPLETED' | 'CANCELLED';
  priority: 'EMERGENCY' | 'HIGH' | 'NORMAL' | 'LOW';
  scheduledDate?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  serviceAddress?: string;
  gateCode?: string;
  reportedIssue?: string;
  notes?: string;
  totalAmount?: number;
  requiredSkills?: string[];
  applianceType?: string;
  complexity?: string;
  customer?: {
    id: string;
    name: string;
    companyName?: string;
    phone: string;
    address?: string;
    city?: string;
    state?: string;
    gateCode?: string;
    accessNotes?: string;
  };
  equipment?: {
    id: string;
    name: string;
    brand: string;
    modelNumber?: string;
    serialNumber?: string;
    warrantyStatus?: string;
  };
  technician?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  };
  createdAt: string;
}

function ScheduleContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const targetJobParam = searchParams?.get('jobId') || searchParams?.get('jobNumber');
  const [focusedJobId, setFocusedJobId] = useState<string | null>(null);
  const handledJobParamRef = useRef<string | null>(null);

  const [jobs, setJobs] = useState<Job[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingJobId, setUpdatingJobId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [viewFilter, setViewFilter] = useState<'ALL' | 'ACTIVE' | 'AVAILABLE'>('ALL');
  const [error, setError] = useState<string | null>(null);

  // Modal states
  const [isNewJobModalOpen, setIsNewJobModalOpen] = useState(false);
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [activeJobForDispatch, setActiveJobForDispatch] = useState<Job | null>(null);
  const [dispatchDate, setDispatchDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [detectedWindow, setDetectedWindow] = useState<string | null>(null);
  const [dispatchServiceAddress, setDispatchServiceAddress] = useState('');
  const [dispatchGateCode, setDispatchGateCode] = useState('');
  const [dispatchReportedIssue, setDispatchReportedIssue] = useState('');
  const [aiRecommendation, setAiRecommendation] = useState<any | null>(null);
  const [isLoadingRecommendation, setIsLoadingRecommendation] = useState(false);
  const [showEmergencyReassign, setShowEmergencyReassign] = useState(false);
  const [checkIns, setCheckIns] = useState<any[]>([]);
  const [isCheckInDrawerOpen, setIsCheckInDrawerOpen] = useState(false);
  const [isSimulateCheckInOpen, setIsSimulateCheckInOpen] = useState(false);
  const [simulateJobId, setSimulateJobId] = useState('');
  const [simulateProgress, setSimulateProgress] = useState(75);
  const [simulateChallenges, setSimulateChallenges] = useState('Replaced 35/5 MFD capacitor; testing compressor cold air draw.');
  const [simulateIsHelpNeeded, setSimulateIsHelpNeeded] = useState(false);
  const [simulateFinishMinutes, setSimulateFinishMinutes] = useState(25);
  const [isSubmittingCheckIn, setIsSubmittingCheckIn] = useState(false);

  // Modal 5: Technician Profile & Work Order History Modal
  const [selectedTechForProfile, setSelectedTechForProfile] = useState<Technician | null>(null);
  const [isTechProfileOpen, setIsTechProfileOpen] = useState(false);
  const [techProfileJobs, setTechProfileJobs] = useState<Job[]>([]);
  const [isLoadingTechProfile, setIsLoadingTechProfile] = useState(false);
  const [techJobsFilterTab, setTechJobsFilterTab] = useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'>('ALL');

  // Form states - New Job
  const [selectedCustId, setSelectedCustId] = useState('');
  const [selectedEquipId, setSelectedEquipId] = useState('');
  const [assignedTechId, setAssignedTechId] = useState('');
  const [helperTechIds, setHelperTechIds] = useState<string[]>([]);

  const handleToggleHelperTech = (techId: string) => {
    setHelperTechIds((prev) =>
      prev.includes(techId) ? prev.filter((id) => id !== techId) : [...prev, techId]
    );
  };
  const [jobTitle, setJobTitle] = useState('');
  const [jobPriority, setJobPriority] = useState<'EMERGENCY' | 'HIGH' | 'NORMAL' | 'LOW'>('NORMAL');
  const [jobStartTime, setJobStartTime] = useState('11:30');
  const [jobEndTime, setJobEndTime] = useState('13:30');
  const [jobReportedIssue, setJobReportedIssue] = useState('');
  const [jobNotes, setJobNotes] = useState('');
  const [jobAmount, setJobAmount] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Searchable Customer State for 1000s of records
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);

  // Load jobs, technicians & customers
  const loadData = async (showLoadingSpinner: boolean = false) => {
    if (showLoadingSpinner) {
      setIsLoading(true);
    }
    setError(null);
    try {
      const [jobsData, techsData, custsData, checkInsData] = await Promise.all([
        apiRequest<Job[]>(`/jobs?date=${selectedDate}${statusFilter !== 'ALL' ? `&status=${statusFilter}` : ''}`),
        apiRequest<Technician[]>('/jobs/technicians'),
        apiRequest<CustomerOption[]>('/customers'),
        apiRequest<{ data: any[] }>('/technician-check-ins').catch(() => null),
      ]);
      setJobs(jobsData);
      setTechnicians(techsData);
      setCustomers(custsData);
      if (checkInsData && Array.isArray((checkInsData as any).data)) {
        setCheckIns((checkInsData as any).data);
      } else if (Array.isArray(checkInsData)) {
        setCheckIns(checkInsData);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load scheduling data');
    } finally {
      if (showLoadingSpinner) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    loadData(true);
  }, [selectedDate, statusFilter]);

  // Selected customer for modal
  const activeCustomer = customers.find((c) => c.id === selectedCustId);

  const selectedTechObj = technicians.find((t) => t.id === assignedTechId);

  // Fast filtered customers for searchable combobox (supports 1000s of CRM records)
  const filteredCustomers = customers
    .filter((c) => {
      if (!customerSearchQuery.trim()) return true;
      const q = customerSearchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        (c.companyName && c.companyName.toLowerCase().includes(q)) ||
        c.phone.toLowerCase().includes(q) ||
        (c.address && c.address.toLowerCase().includes(q))
      );
    })
    .slice(0, 10);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustId || !jobTitle) return;
    setIsSubmitting(true);

    try {
      let startIso: string | undefined = undefined;
      let endIso: string | undefined = undefined;

      if (assignedTechId && jobStartTime && jobEndTime) {
        startIso = new Date(`${selectedDate}T${jobStartTime}:00`).toISOString();
        endIso = new Date(`${selectedDate}T${jobEndTime}:00`).toISOString();
      }

      await apiRequest('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          customerId: selectedCustId,
          equipmentId: selectedEquipId || undefined,
          technicianId: assignedTechId || undefined,
          title: jobTitle,
          priority: jobPriority,
          scheduledDate: selectedDate,
          scheduledStart: startIso,
          scheduledEnd: endIso,
          reportedIssue: jobReportedIssue || undefined,
          notes: jobNotes || undefined,
          totalAmount: jobAmount > 0 ? Number(jobAmount) : undefined,
        }),
      });

      setIsNewJobModalOpen(false);
      resetJobForm();
      await loadData(false);
    } catch (err: any) {
      alert(`Error creating work order: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJobForDispatch || !assignedTechId) return;
    setIsSubmitting(true);

    try {
      const targetDate = dispatchDate || selectedDate;
      const startIso = new Date(`${targetDate}T${jobStartTime}:00`).toISOString();
      const endIso = new Date(`${targetDate}T${jobEndTime}:00`).toISOString();

      let finalNotes = jobNotes.trim();
      finalNotes = finalNotes.replace(/\n?\[Crew:\s*(?:Assistant Techs?|Additional Crew)\s*-[^\]]+\]/gi, '').trim();
      if (helperTechIds.length > 0) {
        const helpers = technicians.filter((t) => helperTechIds.includes(t.id));
        if (helpers.length > 0) {
          const crewDetails = helpers
            .map(
              (h) =>
                `${h.name} (${
                  h.experienceLevel === 'APPRENTICE'
                    ? 'Apprentice'
                    : h.experienceLevel === 'MASTER_SPECIALIST'
                    ? 'Specialist'
                    : h.role?.name || 'Tech'
                })`
            )
            .join(', ');
          finalNotes = finalNotes
            ? `${finalNotes}\n[Crew: Additional Crew - ${crewDetails}]`
            : `[Crew: Additional Crew - ${crewDetails}]`;
        }
      }

      await apiRequest(`/jobs/${activeJobForDispatch.id}/dispatch`, {
        method: 'PATCH',
        body: JSON.stringify({
          technicianId: assignedTechId,
          scheduledDate: targetDate,
          scheduledStart: startIso,
          scheduledEnd: endIso,
          priority: jobPriority,
          notes: finalNotes || undefined,
          serviceAddress: dispatchServiceAddress.trim() || undefined,
          gateCode: dispatchGateCode.trim() || undefined,
          reportedIssue: dispatchReportedIssue.trim() || undefined,
        }),
      });

      // Optimistic instant state update: Move job immediately or update fields in place
      setJobs((prev) =>
        prev.map((j) => {
          if (j.id === activeJobForDispatch.id) {
            const newTech = technicians.find((t) => t.id === assignedTechId);
            const isReassigningTech = Boolean(j.technicianId && assignedTechId && j.technicianId !== assignedTechId);
            const preservedStatus =
              !isReassigningTech && (j.status === 'EN_ROUTE' || j.status === 'ON_SITE' || j.status === 'COMPLETED')
                ? j.status
                : 'DISPATCHED';

            return {
              ...j,
              technicianId: assignedTechId,
              technician: newTech
                ? { id: newTech.id, name: newTech.name, email: newTech.email, phone: newTech.phone }
                : j.technician,
              scheduledDate: targetDate,
              scheduledStart: startIso,
              scheduledEnd: endIso,
              priority: jobPriority as any,
              serviceAddress: dispatchServiceAddress.trim() || j.serviceAddress,
              gateCode: dispatchGateCode.trim() || j.gateCode,
              reportedIssue: dispatchReportedIssue.trim() || j.reportedIssue,
              notes: finalNotes || j.notes,
              status: preservedStatus as any,
            };
          }
          return j;
        })
      );

      if (targetDate !== selectedDate) {
        setSelectedDate(targetDate);
      }

      setIsDispatchModalOpen(false);
      setActiveJobForDispatch(null);
      await loadData(false);
    } catch (err: any) {
      alert(`Error dispatching job: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveSimulatedCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingCheckIn(true);
    try {
      await apiRequest('/technician-check-ins', {
        method: 'POST',
        body: JSON.stringify({
          serviceRequestId: simulateJobId || (jobs[0]?.id ?? undefined),
          progress: String(simulateProgress),
          challenges: simulateChallenges.trim() || undefined,
          isHelpNeeded: simulateIsHelpNeeded,
          expectedFinishMinutes: Number(simulateFinishMinutes) || undefined,
        }),
      });
      setIsSimulateCheckInOpen(false);
      await loadData(false);
    } catch (err: any) {
      alert(`Failed to record check-in: ${err.message}`);
    } finally {
      setIsSubmittingCheckIn(false);
    }
  };

  const handleUpdateStatus = async (jobId: string, newStatus: string) => {
    setUpdatingJobId(jobId);
    // Optimistic UI update: instantly update status without unmounting/flashing the screen
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, status: newStatus as any } : j))
    );

    try {
      await apiRequest(`/jobs/${jobId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      await loadData(false); // Silent background sync
    } catch (err: any) {
      alert(`Failed to update status: ${err.message}`);
      await loadData(false);
    } finally {
      setUpdatingJobId(null);
    }
  };

  const resetJobForm = () => {
    setSelectedCustId('');
    setSelectedEquipId('');
    setAssignedTechId('');
    setJobTitle('');
    setJobPriority('NORMAL');
    setJobStartTime('11:30');
    setJobEndTime('13:30');
    setJobReportedIssue('');
    setJobNotes('');
    setJobAmount(0);
    setCustomerSearchQuery('');
    setIsCustomerDropdownOpen(false);
  };

  const openDispatchDialog = (job: Job) => {
    setActiveJobForDispatch(job);
    const preferredTech =
      technicians.find(
        (t) =>
          t.role?.slug === 'technician' ||
          t.role?.name?.toLowerCase().includes('tech')
      ) || technicians[0];

    // If job was previously assigned to company owner/office staff, default to dedicated field tech
    const isOwnerOrOffice =
      job.technician?.email === 'amohapatra@pods365.com' ||
      !technicians.some(
        (t) =>
          t.id === job.technicianId &&
          (t.role?.slug === 'technician' || t.role?.name?.toLowerCase().includes('tech'))
      );

    setAssignedTechId(
      isOwnerOrOffice && preferredTech ? preferredTech.id : (job.technicianId || preferredTech?.id || '')
    );
    setJobPriority(job.priority || 'NORMAL');
    setDispatchDate(
      job.scheduledDate
        ? new Date(job.scheduledDate).toISOString().split('T')[0]
        : selectedDate || new Date().toISOString().split('T')[0]
    );

    let defaultStart = '09:00';
    let defaultEnd = '13:00';
    let foundWindow: string | null = null;
    let cleanNotes = job.notes || '';

    if (job.notes && job.notes.includes('Preferred Window:')) {
      const match = job.notes.match(/Preferred Window:\s*([^\n\r]+)/i);
      if (match && match[1]) {
        foundWindow = match[1].trim();
        const lower = foundWindow.toLowerCase();
        if (lower.includes('morning') || lower.includes('8:00')) {
          defaultStart = '08:00';
          defaultEnd = '12:00';
        } else if (lower.includes('afternoon') || lower.includes('12:00')) {
          defaultStart = '12:00';
          defaultEnd = '16:00';
        } else if (
          lower.includes('evening') ||
          lower.includes('4:00') ||
          lower.includes('16:00')
        ) {
          defaultStart = '16:00';
          defaultEnd = '20:00';
        }
        cleanNotes = cleanNotes
          .replace(/Preferred Window:\s*[^\n\r]+/i, '')
          .replace(/^\s*[\r\n]/gm, '')
          .trim();
      }
    }

    if (job.scheduledStart) {
      const s = new Date(job.scheduledStart);
      defaultStart = `${String(s.getHours()).padStart(2, '0')}:${String(s.getMinutes()).padStart(2, '0')}`;
    }
    if (job.scheduledEnd) {
      const e = new Date(job.scheduledEnd);
      defaultEnd = `${String(e.getHours()).padStart(2, '0')}:${String(e.getMinutes()).padStart(2, '0')}`;
    }

    const initialHelperIds: string[] = [];
    if (cleanNotes) {
      const helperMatch = cleanNotes.match(/\[Crew:\s*(?:Assistant Techs?|Additional Crew)\s*-\s*([^\]]+)\]/i);
      if (helperMatch && helperMatch[1]) {
        const rawNames = helperMatch[1]
          .split(',')
          .map((s) => s.replace(/\([^)]*\)/g, '').trim())
          .filter(Boolean);
        rawNames.forEach((name) => {
          const matched = technicians.find((t) => t.name.toLowerCase().includes(name.toLowerCase()));
          if (matched && !initialHelperIds.includes(matched.id)) {
            initialHelperIds.push(matched.id);
          }
        });
        cleanNotes = cleanNotes.replace(/\n?\[Crew:\s*(?:Assistant Techs?|Additional Crew)\s*-[^\]]+\]/gi, '').trim();
      }
    }
    setHelperTechIds(initialHelperIds);
    setDetectedWindow(foundWindow);
    setJobStartTime(defaultStart);
    setJobEndTime(defaultEnd);
    setJobNotes(cleanNotes);
    setDispatchServiceAddress(job.serviceAddress || job.customer?.address || '');
    setDispatchGateCode(job.gateCode || job.customer?.gateCode || '');
    setDispatchReportedIssue(job.reportedIssue || job.title || '');
    setShowEmergencyReassign(false);
    setIsDispatchModalOpen(true);

    // Fetch AI technician recommendations for this job (only for jobs not already active or completed)
    setAiRecommendation(null);
    if (job.status !== 'ON_SITE' && job.status !== 'EN_ROUTE' && job.status !== 'COMPLETED') {
      setIsLoadingRecommendation(true);
      apiRequest<any>(`/jobs/${job.id}/technician-recommendations`)
        .then((res) => {
          const list = Array.isArray(res) ? res : (res as any)?.data || [];
          if (list && list.length > 0) {
            setAiRecommendation(list[0]);
          }
        })
        .catch((err) => console.warn('Could not load AI recommendations:', err))
        .finally(() => setIsLoadingRecommendation(false));
    } else {
      setIsLoadingRecommendation(false);
    }
  };

  const openTechnicianProfile = async (tech: Technician) => {
    setSelectedTechForProfile(tech);
    setIsTechProfileOpen(true);
    setIsLoadingTechProfile(true);
    setTechJobsFilterTab('ALL');
    try {
      const res = await apiRequest<Job[] | { data: Job[] }>(`/jobs?technicianId=${tech.id}`);
      const list = Array.isArray(res) ? res : (res as any)?.data || [];
      setTechProfileJobs(list);
    } catch (err) {
      console.error('Failed to load technician work orders:', err);
      setTechProfileJobs([]);
    } finally {
      setIsLoadingTechProfile(false);
    }
  };

  // Dedicated helper to smoothly center the card inside the scrollable <main> container
  const scrollCardIntoView = (jobId: string) => {
    const el = document.getElementById(`job-card-${jobId}`);
    if (!el) return false;

    // 1. Native scrollIntoView
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    } catch {}

    // 2. Direct parent <main> calculation to guarantee absolute vertical centering
    const mainEl = document.querySelector('main');
    if (mainEl) {
      const elRect = el.getBoundingClientRect();
      const mainRect = mainEl.getBoundingClientRect();
      const targetScrollTop =
        mainEl.scrollTop + (elRect.top - mainRect.top) - (mainRect.height / 2) + (elRect.height / 2);
      mainEl.scrollTo({ top: Math.max(0, targetScrollTop), behavior: 'smooth' });
    }
    return true;
  };

  const triggerCenterScroll = (jobId: string) => {
    // Staggered triggers to account for DOM render, font painting, and swimlane card expansion
    [50, 200, 450, 750, 1100].forEach((delay) => {
      setTimeout(() => {
        scrollCardIntoView(jobId);
      }, delay);
    });
  };

  // Deep-link auto-focus from Notifications ("View Details")
  useEffect(() => {
    if (!targetJobParam) return;
    if (handledJobParamRef.current === targetJobParam) return;

    let match = jobs.find(
      (j) =>
        j.id === targetJobParam ||
        (j.jobNumber && j.jobNumber.toLowerCase() === targetJobParam.toLowerCase())
    );

    if (match) {
      handledJobParamRef.current = targetJobParam;
      setFocusedJobId(match.id);

      // Clean the query parameter from URL bar so it doesn't persist or re-trigger on subsequent card clicks
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', window.location.pathname);
      }

      // Auto-switch selected date if scheduled on a different day
      if (match.scheduledDate) {
        const jobDateStr = new Date(match.scheduledDate).toISOString().split('T')[0];
        if (jobDateStr && jobDateStr !== selectedDate) {
          setSelectedDate(jobDateStr);
        }
      }

      // Staggered scroll to center the card in viewport
      triggerCenterScroll(match.id);

      // Keep glowing highlight active for 10 seconds
      const fadeTimer = setTimeout(() => {
        setFocusedJobId(null);
      }, 10000);

      return () => {
        clearTimeout(fadeTimer);
      };
    } else if (jobs.length > 0) {
      // If job is on a different date, fetch it directly
      apiRequest<Job>(`/jobs/${targetJobParam}`)
        .then((fetched) => {
          if (fetched && fetched.id) {
            handledJobParamRef.current = targetJobParam;
            if (typeof window !== 'undefined') {
              window.history.replaceState(null, '', window.location.pathname);
            }
            if (fetched.scheduledDate) {
              const d = new Date(fetched.scheduledDate).toISOString().split('T')[0];
              setSelectedDate(d);
            }
            setJobs((prev) => (prev.some((p) => p.id === fetched.id) ? prev : [fetched, ...prev]));
            setFocusedJobId(fetched.id);
            triggerCenterScroll(fetched.id);
          }
        })
        .catch(() => {});
    }
  }, [targetJobParam, jobs]);

  // Dismiss glowing highlight on click anywhere
  useEffect(() => {
    if (!focusedJobId) return;
    const dismissHighlight = () => {
      setFocusedJobId(null);
    };
    window.addEventListener('click', dismissHighlight);
    return () => window.removeEventListener('click', dismissHighlight);
  }, [focusedJobId]);

  // Slices
  // A job belongs in the Unassigned Triage Queue if it has no technician assigned OR status is UNSCHEDULED,
  // and is not already completed or cancelled.
  const unscheduledJobs = jobs.filter(
    (j) => (!j.technicianId || j.status === 'UNSCHEDULED') && j.status !== 'COMPLETED' && j.status !== 'CANCELLED'
  );
  // Scheduled jobs for swimlanes require an assigned technician
  const scheduledJobs = jobs.filter((j) => Boolean(j.technicianId) && j.status !== 'UNSCHEDULED');

  // Sorted technicians:
  // 1. Technicians with assigned jobs on this date show FIRST!
  // 2. Pure field technicians show before office roles
  // 3. Alphabetical
  const sortedTechnicians = [...technicians].sort((a, b) => {
    const aJobs = scheduledJobs.filter((j) => j.technicianId === a.id).length;
    const bJobs = scheduledJobs.filter((j) => j.technicianId === b.id).length;

    // Rule 1: Highest job count first (Technicians with active jobs appear first!)
    if (bJobs !== aJobs) {
      return bJobs - aJobs;
    }

    // Rule 2: Dedicated technicians before office roles
    const aIsTech = a.role?.slug === 'technician' || a.role?.name?.toLowerCase().includes('tech') ? 1 : 0;
    const bIsTech = b.role?.slug === 'technician' || b.role?.name?.toLowerCase().includes('tech') ? 1 : 0;
    if (bIsTech !== aIsTech) {
      return bIsTech - aIsTech;
    }

    // Rule 3: Name alphabetical
    return a.name.localeCompare(b.name);
  });

  // Filter out office accounts (owner, dispatcher, sales_estimator) IF they have 0 jobs scheduled
  // (Office staff should only take up a swimlane if an actual work order was assigned to them)
  const relevantTechnicians = sortedTechnicians.filter((tech) => {
    const jobCount = scheduledJobs.filter((j) => j.technicianId === tech.id).length;
    if (jobCount > 0) return true;
    return tech.role?.slug === 'technician' || tech.role?.name?.toLowerCase().includes('tech');
  });

  const activeTechCount = relevantTechnicians.filter((t) =>
    scheduledJobs.some((j) => j.technicianId === t.id)
  ).length;
  const availableTechCount = relevantTechnicians.length - activeTechCount;

  // Filter based on selected view tab
  const displayedTechnicians = relevantTechnicians.filter((tech) => {
    const hasJobs = scheduledJobs.some((j) => j.technicianId === tech.id);
    if (viewFilter === 'ACTIVE') return hasJobs;
    if (viewFilter === 'AVAILABLE') return !hasJobs;
    return true;
  });

  const getPriorityBadge = (p: string) => {
    switch (p) {
      case 'EMERGENCY':
        return <Badge variant="danger" dot>EMERGENCY</Badge>;
      case 'HIGH':
        return <Badge variant="warning">HIGH PRIORITY</Badge>;
      default:
        return <Badge variant="neutral">STANDARD</Badge>;
    }
  };

  const getStatusBadge = (s: string) => {
    switch (s) {
      case 'DISPATCHED':
        return <Badge variant="warning">DISPATCHED</Badge>;
      case 'EN_ROUTE':
        return <Badge variant="info" dot>ON ROUTE</Badge>;
      case 'ON_SITE':
        return <Badge variant="primary" dot>ON SITE</Badge>;
      case 'COMPLETED':
        return <Badge variant="success">COMPLETED</Badge>;
      case 'CANCELLED':
        return <Badge variant="danger">CANCELLED</Badge>;
      default:
        return <Badge variant="neutral">SCHEDULED</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Date Control */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-border/40">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
            <CalendarDays className="w-6 h-6 text-primary" />
            <span>Schedule & Technician Swimlanes</span>
          </h1>
          <p className="text-xs text-muted mt-1">
            Real-time technician dispatch board, time windows, on-site sync, and unassigned triage queue.
          </p>
        </div>

        {/* Action Controls & Date Picker Group */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Date Picker Control Segment */}
          <div className="flex items-center bg-surface border border-border rounded-xl h-9 px-1 shadow-sm">
            <button
              onClick={() => {
                const d = new Date(selectedDate);
                d.setDate(d.getDate() - 1);
                setSelectedDate(d.toISOString().split('T')[0]);
              }}
              className="p-1 rounded-lg text-muted hover:text-white hover:bg-surface-elevated transition-colors"
              title="Previous Day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="text-xs font-bold text-white px-2 select-none whitespace-nowrap">
              {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
            </span>

            <button
              onClick={() => {
                const d = new Date(selectedDate);
                d.setDate(d.getDate() + 1);
                setSelectedDate(d.toISOString().split('T')[0]);
              }}
              className="p-1 rounded-lg text-muted hover:text-white hover:bg-surface-elevated transition-colors"
              title="Next Day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setSelectedDate(new Date().toISOString().split('T')[0])}
              className="text-[11px] font-semibold text-primary hover:text-accent px-2 py-0.5 ml-0.5 border-l border-border/80 rounded transition-colors"
              title="Jump to Today"
            >
              Today
            </button>
          </div>

          <div className="h-5 w-px bg-border/60 hidden sm:block mx-0.5" />

          {/* Secondary Tools: Tech Check-Ins & Customer Booking */}
          <button
            onClick={() => setIsCheckInDrawerOpen(true)}
            className={`flex items-center gap-1.5 px-3 h-9 rounded-xl text-xs font-semibold border transition-all ${
              checkIns.some((c) => c.isHelpNeeded)
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 hover:bg-rose-500/30 animate-pulse'
                : checkIns.length > 0
                ? 'bg-sky-500/15 text-sky-300 border-sky-500/30 hover:bg-sky-500/25'
                : 'bg-surface hover:bg-surface-elevated text-slate-200 border-border'
            }`}
            title="Open Mid-Job Technician Live Check-In Feed"
          >
            <PhoneCall className="w-3.5 h-3.5 text-sky-400" />
            <span>Tech Check-Ins</span>
            {checkIns.length > 0 && (
              <span
                className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  checkIns.some((c) => c.isHelpNeeded)
                    ? 'bg-rose-500 text-white'
                    : 'bg-primary text-white'
                }`}
              >
                {checkIns.length}
              </span>
            )}
          </button>

          <a
            href={`/book/${user?.tenantSlug || 'desert-air'}`}
            target="_blank"
            rel="noreferrer"
            className="hidden md:flex items-center gap-1.5 px-3 h-9 rounded-xl bg-surface hover:bg-surface-elevated text-xs font-semibold text-slate-200 border border-border transition-colors"
            title="Open Public Customer Self-Service Booking Page"
          >
            <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
            <span>Booking Page</span>
          </a>

          {/* Primary Action Button */}
          <Button
            size="sm"
            onClick={() => {
              resetJobForm();
              setIsNewJobModalOpen(true);
            }}
            className="h-9 px-3.5 font-bold shadow-lg shadow-primary-glow"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            <span>Book Work Order</span>
          </Button>
        </div>
      </div>

      {/* Unscheduled Triage Queue Banner */}
      {unscheduledJobs.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Unassigned Work Orders Queue ({unscheduledJobs.length})
              </h3>
            </div>
            <span className="text-[11px] text-amber-200/80">Pending technician allocation</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {unscheduledJobs.map((j) => {
              const isFocused = focusedJobId === j.id;
              return (
                <div
                  key={j.id}
                  id={`job-card-${j.id}`}
                  className={`p-3.5 rounded-xl bg-surface/90 flex flex-col justify-between transition-all duration-300 ${
                    isFocused
                      ? 'border-2 border-red-500 ring-4 ring-red-500/50 shadow-2xl shadow-red-500/60 animate-pulse'
                      : 'border border-amber-500/30 hover:border-amber-400/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-accent">{j.jobNumber || 'JOB'}</span>
                      {getPriorityBadge(j.priority)}
                    </div>
                    <h4 className="font-bold text-white text-xs mt-1.5 line-clamp-2">{j.title}</h4>
                    <p className="text-[11px] text-muted mt-1 truncate">
                      {j.customer?.companyName || j.customer?.name} · {j.serviceAddress || 'No address'}
                    </p>
                    {j.scheduledDate && (
                      <p className="text-[10px] text-amber-300/90 font-mono mt-1.5 bg-amber-500/15 px-2 py-0.5 rounded inline-block">
                        Target: {new Date(j.scheduledDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                        {j.scheduledStart && ` · ${new Date(j.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                      </p>
                    )}
                  </div>

                  <Button
                    size="sm"
                    onClick={() => openDispatchDialog(j)}
                    className="mt-3 text-xs w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold"
                  >
                    <Truck className="w-3.5 h-3.5 mr-1.5" />
                    Dispatch Technician
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Swimlane Filter Tabs & Metric Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 p-1 bg-surface border border-border rounded-xl">
          <button
            onClick={() => setViewFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              viewFilter === 'ALL'
                ? 'bg-primary text-white shadow-sm'
                : 'text-muted hover:text-white'
            }`}
          >
            All Swimlanes ({relevantTechnicians.length})
          </button>
          <button
            onClick={() => setViewFilter('ACTIVE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              viewFilter === 'ACTIVE'
                ? 'bg-primary text-white shadow-sm'
                : 'text-muted hover:text-white'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-sky-400" />
            Active Assigned ({activeTechCount})
          </button>
          <button
            onClick={() => setViewFilter('AVAILABLE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              viewFilter === 'AVAILABLE'
                ? 'bg-primary text-white shadow-sm'
                : 'text-muted hover:text-white'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Available / Idle ({availableTechCount})
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
            Available
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
            Active Job
          </span>
          <span className="hidden md:inline text-[11px] text-slate-500 font-mono">
            Sorted by Active Jobs First
          </span>
        </div>
      </div>

      {/* Technician Swimlanes */}
      {isLoading ? (
        <div className="py-24 text-center text-muted text-xs">
          <div className="w-8 h-8 rounded-xl bg-primary/20 border border-primary/40 animate-pulse mx-auto mb-3" />
          Loading technician swimlanes & work orders...
        </div>
      ) : displayedTechnicians.length === 0 ? (
        <div className="py-16 text-center text-muted rounded-2xl bg-surface border border-border">
          <User className="w-8 h-8 mx-auto mb-2 text-subtle" />
          <p className="text-sm font-bold text-white">No matching technicians</p>
          <p className="text-xs text-muted mt-1">Try switching to 'All Swimlanes' tab or assign a work order.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
          {displayedTechnicians.map((tech) => {
            const techJobs = scheduledJobs.filter((j) => j.technicianId === tech.id);

            return (
              <div
                key={tech.id}
                className="rounded-3xl bg-surface/90 border border-border flex flex-col overflow-hidden shadow-xl"
              >
                {/* Swimlane Column Header (Click to open Technician Profile & Work Orders) */}
                <div
                  onClick={() => openTechnicianProfile(tech)}
                  className="p-4 border-b border-border bg-surface-elevated/70 flex items-center justify-between cursor-pointer hover:bg-surface-elevated transition-colors group select-none"
                  title={`Click to view ${tech.name}'s profile & work order history`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-primary to-ai flex items-center justify-center text-white font-bold text-sm shadow-md group-hover:scale-105 transition-transform">
                      {tech.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-bold text-white text-sm group-hover:text-primary transition-colors flex items-center gap-1">
                          {tech.name}
                          <ExternalLink className="w-3 h-3 text-muted group-hover:text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                        </h3>
                        {techJobs.length > 0 && (
                          <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" title="Active on job" />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-mono text-ai uppercase font-semibold">
                          {tech.role?.name || 'Technician'}
                        </span>
                        {tech.experienceLevel === 'MASTER_SPECIALIST' && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            ⭐ Specialist
                          </span>
                        )}
                      </div>

                      {/* Technician Dynamic Skills */}
                      {tech.skills && tech.skills.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 mt-1 max-w-[200px]">
                          {tech.skills.slice(0, 2).map((s) => (
                            <span
                              key={s}
                              className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-primary/15 text-accent border border-primary/20 truncate max-w-[110px]"
                              title={s}
                            >
                              ⚡ {s}
                            </span>
                          ))}
                          {tech.skills.length > 2 && (
                            <span className="text-[8px] text-muted font-bold">
                              +{tech.skills.length - 2}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5">
                    {techJobs.length > 0 ? (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30 flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5" />
                        {techJobs.length} {techJobs.length === 1 ? 'Job' : 'Jobs'}
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Available
                      </span>
                    )}
                    <span className="text-[10px] text-muted group-hover:text-accent font-semibold flex items-center gap-0.5 transition-colors">
                      Profile
                      <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>

                {/* Scheduled Jobs in this Lane */}
                <div className="p-4 space-y-3 min-h-[300px]">
                  {techJobs.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border/80 bg-surface-card/40 p-5 flex flex-col items-center text-center justify-between space-y-4 min-h-[220px]">
                      <div className="space-y-2">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          Available for Dispatch
                        </div>
                        <p className="text-xs font-semibold text-slate-300">
                          Full Day Shift Open
                        </p>
                        <p className="text-[11px] text-muted max-w-[200px]">
                          08:00 AM – 06:00 PM · No active assignments on this date
                        </p>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          resetJobForm();
                          setAssignedTechId(tech.id);
                          setIsNewJobModalOpen(true);
                        }}
                        className="w-full text-xs border-dashed border-primary/40 text-primary hover:bg-primary/10 hover:border-primary transition-all"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1.5" />
                        Dispatch to {tech.name.split(' ')[0]}
                      </Button>
                    </div>
                  ) : (
                    techJobs.map((j) => {
                      const startTime = j.scheduledStart
                        ? new Date(j.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '';
                      const endTime = j.scheduledEnd
                        ? new Date(j.scheduledEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : '';
                      const isUpdating = updatingJobId === j.id;
                      const isFocused = focusedJobId === j.id;
                      const isEmergency = j.priority === 'EMERGENCY';

                      return (
                        <Card
                          key={j.id}
                          id={`job-card-${j.id}`}
                          className={`space-y-3 bg-surface-card transition-all duration-300 ${
                            isFocused
                              ? isEmergency
                                ? 'border-2 border-red-500 ring-4 ring-red-500/50 shadow-2xl shadow-red-500/60 animate-pulse'
                                : 'border-2 border-primary ring-4 ring-primary/50 shadow-2xl shadow-primary/60 animate-pulse'
                              : 'border-border hover:border-border-hover'
                          }`}
                        >
                          {/* Card Top */}
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-accent">
                                  {j.jobNumber}
                                </span>
                                {getPriorityBadge(j.priority)}
                              </div>
                              <h4 className="font-bold text-white text-xs mt-1.5 line-clamp-2">
                                {j.title}
                              </h4>
                              {j.notes && (j.notes.includes('[Crew: Additional Crew -') || j.notes.includes('[Crew: Assistant Tech -')) && (() => {
                                const match = j.notes.match(/\[Crew:\s*(?:Assistant Techs?|Additional Crew)\s*-\s*([^\]]+)\]/i);
                                if (!match || !match[1]) return null;
                                const rawMembers = match[1]
                                  .split(',')
                                  .map((s) => s.replace(/\([^)]*\)/g, '').trim())
                                  .filter(Boolean);
                                if (rawMembers.length === 0) return null;
                                return (
                                  <div className="flex flex-wrap items-center gap-1 mt-1.5">
                                    <span className="text-[10px] text-sky-400 font-bold flex items-center gap-1">
                                      <Users className="w-3 h-3 text-sky-400" />
                                      <span>+ Crew ({rawMembers.length}):</span>
                                    </span>
                                    {rawMembers.map((name) => {
                                      const helperTech = technicians.find((t) => t.name.toLowerCase().includes(name.toLowerCase()));
                                      return (
                                        <span
                                          key={name}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (helperTech) openTechnicianProfile(helperTech);
                                          }}
                                          className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-sky-500/15 border border-sky-500/30 text-[10px] font-semibold text-sky-300 hover:bg-sky-500/25 cursor-pointer transition-colors"
                                          title={`Click to view ${name}'s profile`}
                                        >
                                          <span>{name}</span>
                                          <Eye className="w-2.5 h-2.5 opacity-60" />
                                        </span>
                                      );
                                    })}
                                  </div>
                                );
                              })()}
                              {j.scheduledDate && new Date(j.scheduledDate).toLocaleDateString('en-CA') !== selectedDate && (
                                <span className="inline-block mt-1 text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded font-mono font-medium">
                                  Active from {new Date(j.scheduledDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                                </span>
                              )}
                            </div>
                            {getStatusBadge(j.status)}
                          </div>

                          {/* Time & Customer Info */}
                          <div className="p-2.5 rounded-xl bg-surface-elevated/70 border border-border/60 space-y-1.5 text-xs">
                            <div className="flex items-center gap-1.5 font-bold text-slate-200">
                              <Clock className="w-3.5 h-3.5 text-ai" />
                              <span>{startTime} – {endTime}</span>
                            </div>

                            <p className="font-semibold text-slate-300 truncate">
                              {j.customer?.companyName || j.customer?.name}
                            </p>

                            {j.serviceAddress && (
                              <p className="text-[11px] text-muted truncate flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-subtle shrink-0" />
                                <span>{j.serviceAddress}</span>
                              </p>
                            )}

                            {j.gateCode && (
                              <p className="text-[10px] text-amber-400 font-mono flex items-center gap-1">
                                <Key className="w-3 h-3 shrink-0" />
                                <span>Gate: {j.gateCode}</span>
                              </p>
                            )}
                          </div>

                          {/* Equipment Tag */}
                          {j.equipment && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                              <Wrench className="w-3 h-3 text-primary shrink-0" />
                              <span className="truncate">{j.equipment.brand} · {j.equipment.name}</span>
                            </div>
                          )}

                          {/* Mid-Job Technician Live Check-In Pill */}
                          {(() => {
                            const jobCheckIn = checkIns.find(
                              (c) =>
                                c.serviceRequestId === j.id ||
                                c.rawServiceRequestId === j.id ||
                                c.jobId === j.id ||
                                (c.jobNumber && j.jobNumber && c.jobNumber.toLowerCase() === j.jobNumber.toLowerCase()) ||
                                (j.technician && c.technicianName && c.technicianName.toLowerCase() === j.technician.name.toLowerCase())
                            );
                            if (!jobCheckIn) return null;

                            const isUrgent = jobCheckIn.isHelpNeeded;
                            const hasChallenges = Boolean(jobCheckIn.challenges && jobCheckIn.challenges.trim());

                            if (isUrgent) {
                              return (
                                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 space-y-1.5 shadow-sm">
                                  <div className="flex items-center justify-between font-bold">
                                    <span className="flex items-center gap-1.5 text-rose-300">
                                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                                      <span>🔴 Help Requested (Manager Alert)</span>
                                    </span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/30 text-rose-200 font-mono">
                                      {jobCheckIn.progress}% DONE
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-rose-100 font-medium">
                                    {jobCheckIn.challenges || 'Technician requested manager assistance on-site.'}
                                  </p>
                                  {jobCheckIn.expectedFinishMinutes && (
                                    <p className="text-[10px] text-rose-300/80 font-mono">
                                      Est. finish: ~{jobCheckIn.expectedFinishMinutes} mins
                                    </p>
                                  )}
                                </div>
                              );
                            }

                            if (hasChallenges) {
                              return (
                                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200 space-y-1 shadow-sm">
                                  <div className="flex items-center justify-between font-bold">
                                    <span className="flex items-center gap-1.5 text-amber-300">
                                      <span>⚠️ {jobCheckIn.challenges}</span>
                                    </span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-200 font-mono">
                                      {jobCheckIn.progress}% DONE
                                    </span>
                                  </div>
                                  {jobCheckIn.expectedFinishMinutes && (
                                    <p className="text-[10px] text-amber-300/80 font-mono">
                                      Est. finish: ~{jobCheckIn.expectedFinishMinutes} mins
                                    </p>
                                  )}
                                </div>
                              );
                            }

                            return (
                              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between shadow-sm">
                                <div className="flex items-center gap-2 truncate">
                                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                  <span className="font-bold text-emerald-300">🟢 {jobCheckIn.progress}% Complete</span>
                                  {jobCheckIn.expectedFinishMinutes && (
                                    <span className="text-[11px] text-emerald-400/80 truncate">
                                      (~{jobCheckIn.expectedFinishMinutes}m remaining)
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                                  ON TRACK
                                </span>
                              </div>
                            );
                          })()}

                          {/* Hand-Back & Autonomous Re-Dispatch Pill */}
                          {j.notes && (j.notes.includes('Declined by') || j.notes.includes('re-assigned') || j.notes.includes('Handed back')) && (
                            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-300 flex items-center justify-between">
                              <span className="font-semibold truncate">⚡ Hand-Back Handled · Next Tech Assigned</span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 font-mono">AUTONOMOUS</span>
                            </div>
                          )}

                          {/* Status Lifecycle Action Buttons */}
                          <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2">
                            {j.status === 'SCHEDULED' && (() => {
                              const todayDateStr = new Date().toISOString().split('T')[0];
                              const jobDateStr = j.scheduledDate ? j.scheduledDate.split('T')[0] : selectedDate;
                              const isFuture = jobDateStr > todayDateStr;
                              return (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={isUpdating}
                                  className={`w-full text-xs h-7 transition-all ${
                                    isFuture
                                      ? 'border-slate-700/80 text-slate-400 hover:border-amber-500/50 hover:text-amber-300'
                                      : 'border-primary/40 text-primary hover:bg-primary/10'
                                  }`}
                                  onClick={() => {
                                    if (isFuture) {
                                      const confirmDispatch = window.confirm(
                                        `⚠️ Early Dispatch Notice:\n\nThis work order is scheduled for tomorrow (${jobDateStr}).\n\nDispatching now will send an SMS to the customer stating the technician is on the way today.\n\nAre you sure you want to dispatch early?`
                                      );
                                      if (!confirmDispatch) return;
                                    }
                                    handleUpdateStatus(j.id, 'DISPATCHED');
                                  }}
                                >
                                  {isUpdating ? (
                                    <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />
                                  ) : (
                                    <Truck className="w-3 h-3 mr-1.5" />
                                  )}
                                  <span>{isUpdating ? 'Dispatching...' : isFuture ? 'Scheduled (Tomorrow)' : 'Dispatch Tech'}</span>
                                </Button>
                              );
                            })()}
                            {j.status === 'DISPATCHED' && (
                              <Button
                                size="sm"
                                disabled={isUpdating}
                                className="w-full text-xs h-7 bg-sky-600 hover:bg-sky-500 font-semibold"
                                onClick={() => handleUpdateStatus(j.id, 'EN_ROUTE')}
                              >
                                {isUpdating ? (
                                  <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />
                                ) : null}
                                <span>{isUpdating ? 'Updating...' : 'Mark En Route'}</span>
                              </Button>
                            )}
                            {j.status === 'EN_ROUTE' && (
                              <Button
                                size="sm"
                                disabled={isUpdating}
                                className="w-full text-xs h-7 bg-primary hover:bg-primary-hover font-semibold"
                                onClick={() => handleUpdateStatus(j.id, 'ON_SITE')}
                              >
                                {isUpdating ? (
                                  <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />
                                ) : null}
                                <span>{isUpdating ? 'Updating...' : 'Mark On Site'}</span>
                              </Button>
                            )}
                            {j.status === 'ON_SITE' && (
                              <Button
                                size="sm"
                                disabled={isUpdating}
                                className="w-full text-xs h-7 bg-emerald-600 hover:bg-emerald-500 font-bold shadow-md shadow-emerald-950/40"
                                onClick={() => handleUpdateStatus(j.id, 'COMPLETED')}
                              >
                                {isUpdating ? (
                                  <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                                )}
                                <span>{isUpdating ? 'Completing...' : 'Complete Work Order'}</span>
                              </Button>
                            )}
                            {j.status === 'COMPLETED' && (
                              <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                Done & Invoiced
                              </span>
                            )}

                            <div className="flex items-center gap-1.5">
                              <a
                                href={`/track/${j.id}`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2 py-1 rounded-lg bg-surface-elevated hover:bg-slate-700 text-subtle hover:text-white transition-colors flex items-center gap-1 text-[11px]"
                                title="Customer Live Tracking View"
                              >
                                <ExternalLink className="w-3 h-3 text-sky-400" />
                                <span>Track</span>
                              </a>

                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-xs h-7 text-subtle hover:text-white"
                                onClick={() => openDispatchDialog(j)}
                              >
                                Edit
                              </Button>
                            </div>
                          </div>
                        </Card>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal 1: Create New Work Order */}
      <Modal
        isOpen={isNewJobModalOpen}
        onClose={() => setIsNewJobModalOpen(false)}
        title="Book New Work Order"
        description="Create an operational job ticket and assign a technician to the schedule."
        maxWidth="xl"
      >
        <form onSubmit={handleCreateJob} className="space-y-4">
          {/* Customer Selection - Searchable Typeahead Combobox for 1,000s of Customers */}
          <div className="relative">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Select Customer Account *
              </label>
              <span className="text-[11px] text-muted">
                {customers.length} total accounts in CRM
              </span>
            </div>

            {selectedCustId && activeCustomer ? (
              <div className="p-3 rounded-2xl bg-surface-elevated border border-primary/40 flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">
                      {activeCustomer.companyName
                        ? `${activeCustomer.companyName} (${activeCustomer.name})`
                        : activeCustomer.name}
                    </span>
                    <Badge variant={activeCustomer.customerType === 'COMMERCIAL' ? 'info' : 'neutral'}>
                      {activeCustomer.customerType || 'RESIDENTIAL'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-subtle">
                    {activeCustomer.phone} {activeCustomer.address ? `· ${activeCustomer.address}` : ''}
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-xs h-7"
                  onClick={() => {
                    setSelectedCustId('');
                    setSelectedEquipId('');
                    setCustomerSearchQuery('');
                    setIsCustomerDropdownOpen(true);
                  }}
                >
                  Change
                </Button>
              </div>
            ) : (
              <div className="relative">
                <div className="relative">
                  <Search className="w-4 h-4 text-muted absolute left-3.5 top-3 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search thousands of clients by name, company, phone, or address..."
                    value={customerSearchQuery}
                    onChange={(e) => {
                      setCustomerSearchQuery(e.target.value);
                      setIsCustomerDropdownOpen(true);
                    }}
                    onFocus={() => setIsCustomerDropdownOpen(true)}
                    className="w-full pl-9 pr-9 py-2.5 bg-surface border border-border rounded-xl text-xs text-white placeholder-muted focus:outline-none focus:border-primary transition-colors"
                  />
                  {customerSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setCustomerSearchQuery('')}
                      className="absolute right-3 top-2.5 text-muted hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {isCustomerDropdownOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 max-h-60 overflow-y-auto bg-surface-card border border-border rounded-2xl shadow-2xl p-1.5 space-y-1">
                    {filteredCustomers.length > 0 ? (
                      filteredCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCustId(c.id);
                            setSelectedEquipId('');
                            setIsCustomerDropdownOpen(false);
                            setCustomerSearchQuery('');
                          }}
                          className="w-full text-left p-2.5 rounded-xl hover:bg-surface-elevated flex items-center justify-between transition-colors group"
                        >
                          <div className="space-y-0.5 min-w-0 pr-2">
                            <p className="text-xs font-semibold text-white group-hover:text-primary transition-colors truncate">
                              {c.companyName ? `${c.companyName} (${c.name})` : c.name}
                            </p>
                            <p className="text-[11px] text-muted truncate">
                              {c.phone} {c.address ? `· ${c.address}` : ''}
                            </p>
                          </div>
                          <Badge variant="neutral" className="text-[10px] shrink-0">
                            {c.customerType || 'CLIENT'}
                          </Badge>
                        </button>
                      ))
                    ) : (
                      <div className="p-4 text-center text-xs text-muted">
                        No customers match &quot;{customerSearchQuery}&quot;
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Equipment Dropdown */}
          {activeCustomer && activeCustomer.equipments && activeCustomer.equipments.length > 0 && (
            <div>
              <label className="text-xs font-bold text-ai uppercase tracking-wider block mb-1.5">
                Target Installed Unit (Optional)
              </label>
              <select
                value={selectedEquipId}
                onChange={(e) => setSelectedEquipId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-surface border border-border rounded-xl text-xs text-white focus:outline-none focus:border-ai"
              >
                <option value="">-- None / General Service --</option>
                {activeCustomer.equipments.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.brand} {eq.name} {eq.modelNumber ? `(${eq.modelNumber})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Job Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Input
                label="Work Order Title"
                required
                placeholder="e.g. AC Blowing Warm Air / Emergency Coils Freezing"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                Priority
              </label>
              <select
                value={jobPriority}
                onChange={(e) => setJobPriority(e.target.value as any)}
                className="w-full px-3.5 py-2.5 bg-surface border border-border rounded-xl text-xs text-white focus:outline-none focus:border-primary"
              >
                <option value="EMERGENCY">Emergency (Red)</option>
                <option value="HIGH">High Priority</option>
                <option value="NORMAL">Standard</option>
                <option value="LOW">Low</option>
              </select>
            </div>
          </div>

          <Input
            label="Reported Symptoms / Customer Description"
            placeholder="e.g. Rooftop Carrier Packaged Unit 5-Ton - Freezing at coils, thermostat error E4"
            value={jobReportedIssue}
            onChange={(e) => setJobReportedIssue(e.target.value)}
          />

          {/* Dispatch Assignment Accordion */}
          <div className="p-4 rounded-2xl bg-surface border border-border space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
              Schedule & Technician Allocation
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                  Assign Technician
                </label>
                <select
                  value={assignedTechId}
                  onChange={(e) => setAssignedTechId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-surface-elevated border border-border rounded-xl text-xs text-white focus:outline-none focus:border-primary"
                >
                  <option value="">-- Unassigned (Triage Queue) --</option>
                  <optgroup label="⚡ Certified Field Technicians (Recommended)">
                    {technicians
                      .filter((t) => t.role?.slug === 'technician' || t.role?.name?.toLowerCase().includes('tech'))
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          ⚡ {t.name} (Field Tech{t.skills && t.skills.length > 0 ? ` · ${t.skills.slice(0, 2).join(', ')}` : ''})
                        </option>
                      ))}
                  </optgroup>
                  {technicians.some((t) => t.role?.slug !== 'technician' && !t.role?.name?.toLowerCase().includes('tech')) && (
                    <optgroup label="👤 Office & Management (Backup Only)">
                      {technicians
                        .filter((t) => t.role?.slug !== 'technician' && !t.role?.name?.toLowerCase().includes('tech'))
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            👤 {t.name} ({t.role?.name || 'Office'})
                          </option>
                        ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div>
                <Input
                  label="Start Window"
                  type="time"
                  value={jobStartTime}
                  onChange={(e) => setJobStartTime(e.target.value)}
                />
              </div>

              <div>
                <Input
                  label="End Window"
                  type="time"
                  value={jobEndTime}
                  onChange={(e) => setJobEndTime(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button type="button" variant="ghost" onClick={() => setIsNewJobModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Create Work Order
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Quick Dispatch / Reschedule */}
      <Modal
        isOpen={isDispatchModalOpen}
        onClose={() => setIsDispatchModalOpen(false)}
        title={
          activeJobForDispatch?.status === 'ON_SITE'
            ? `Active Work Order — ${activeJobForDispatch?.jobNumber || 'JOB'}`
            : activeJobForDispatch?.status === 'EN_ROUTE'
            ? `Technician In Transit — ${activeJobForDispatch?.jobNumber || 'JOB'}`
            : activeJobForDispatch?.status === 'COMPLETED'
            ? `Completed Work Order — ${activeJobForDispatch?.jobNumber || 'JOB'}`
            : activeJobForDispatch?.status === 'UNSCHEDULED'
            ? `Dispatch ${activeJobForDispatch?.jobNumber || 'Work Order'}`
            : `Manage Dispatch — ${activeJobForDispatch?.jobNumber || 'Work Order'}`
        }
        description={
          activeJobForDispatch?.status === 'ON_SITE'
            ? 'Technician is currently on-site performing diagnostics or repair. Review or update site notes, access codes, and equipment details below.'
            : activeJobForDispatch?.status === 'EN_ROUTE'
            ? 'Technician is en route to the service location. Dispatch instructions and gate codes will be accessible upon arrival.'
            : activeJobForDispatch?.status === 'COMPLETED'
            ? 'This work order has been completed. Review job notes, technician resolution details, and service logs.'
            : activeJobForDispatch?.status === 'UNSCHEDULED'
            ? 'Allocate work order to a technician lane, verify site access details, and lock in the customer arrival window.'
            : 'Update assigned technician, arrival window, or site instructions before tech departs.'
        }
        maxWidth="2xl"
      >
        <form onSubmit={handleQuickDispatch} className="space-y-4">
          {/* Live Contextual Status Banners */}
          {activeJobForDispatch?.status === 'ON_SITE' && (
            <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-300">Technician Currently On-Site</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      LIVE IN PROGRESS
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-300 mt-0.5">
                    {selectedTechObj?.name || activeJobForDispatch.technician?.name || 'Assigned Tech'} is servicing this unit at the customer premises.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!activeJobForDispatch) return;
                  await handleUpdateStatus(activeJobForDispatch.id, 'COMPLETED');
                  setIsDispatchModalOpen(false);
                }}
                disabled={updatingJobId === activeJobForDispatch?.id}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50 shrink-0 self-start sm:self-auto"
              >
                {updatingJobId === activeJobForDispatch?.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                Mark Completed
              </button>
            </div>
          )}

          {activeJobForDispatch?.status === 'EN_ROUTE' && (
            <div className="p-3.5 rounded-xl border border-sky-500/30 bg-sky-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-sky-500"></span>
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sky-300">Technician In Transit</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                      EN ROUTE
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-300 mt-0.5">
                    {selectedTechObj?.name || activeJobForDispatch.technician?.name || 'Assigned Tech'} is traveling to the customer location.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!activeJobForDispatch) return;
                  await handleUpdateStatus(activeJobForDispatch.id, 'ON_SITE');
                  setIsDispatchModalOpen(false);
                }}
                disabled={updatingJobId === activeJobForDispatch?.id}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50 shrink-0 self-start sm:self-auto"
              >
                {updatingJobId === activeJobForDispatch?.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wrench className="w-3.5 h-3.5" />
                )}
                Mark On Site
              </button>
            </div>
          )}

          {activeJobForDispatch?.status === 'COMPLETED' && (
            <div className="p-3.5 rounded-xl border border-zinc-700 bg-zinc-900/70 flex items-center gap-3 text-xs text-zinc-300">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">Work Order Completed</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    RESOLVED
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Service was successfully concluded. Resolution logs and technician history are archived below.
                </p>
              </div>
            </div>
          )}

          {/* AI Technician Match Recommendation (Only displayed for Unscheduled or Pre-Route Dispatched jobs) */}
          {activeJobForDispatch?.status !== 'ON_SITE' &&
            activeJobForDispatch?.status !== 'EN_ROUTE' &&
            activeJobForDispatch?.status !== 'COMPLETED' && (
              <>
                {isLoadingRecommendation ? (
                  <div className="p-3 rounded-xl bg-surface border border-border text-xs text-muted flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                    <span>Elijah Dispatcher calculating optimal technician match based on skills & availability...</span>
                  </div>
                ) : aiRecommendation ? (
                  <div className="p-3.5 rounded-xl bg-gradient-to-r from-primary/20 via-blue-500/10 to-transparent border border-primary/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-primary/25 border border-primary/40 flex items-center justify-center text-primary shrink-0 mt-0.5">
                        <Sparkles className="w-4 h-4 fill-primary" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-white">Elijah AI Match: {aiRecommendation.technician?.name}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                            {aiRecommendation.matchScore ? `${aiRecommendation.matchScore}% Match` : 'Top Match'}
                          </span>
                          {aiRecommendation.isSpecialist && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                              ⭐ Specialist
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-300">
                          {aiRecommendation.why} · {aiRecommendation.distanceMiles} mi away · {aiRecommendation.jobsThatDay} job(s) today
                        </p>
                        {aiRecommendation.matchedSkills && aiRecommendation.matchedSkills.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                            <span className="text-[10px] text-muted font-bold">Skills Matched:</span>
                            {aiRecommendation.matchedSkills.map((s: string) => (
                              <span key={s} className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                                ✓ {s}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (aiRecommendation.technician?.id) {
                          setAssignedTechId(aiRecommendation.technician.id);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-md transition-all shrink-0 flex items-center gap-1 self-start sm:self-auto"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Apply Match
                    </button>
                  </div>
                ) : null}
              </>
            )}

          {/* Work Order Overview Card */}
          <div className="p-4 rounded-xl bg-surface border border-border space-y-3">
            {/* Header: Job Number & Priority & Status */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-accent bg-accent/10 px-2 py-0.5 rounded border border-accent/20">
                  {activeJobForDispatch?.jobNumber || 'JOB'}
                </span>
                {getPriorityBadge(jobPriority)}
                {activeJobForDispatch?.status && getStatusBadge(activeJobForDispatch.status)}
              </div>
              <span className="text-[11px] font-medium text-muted">
                Created:{' '}
                {activeJobForDispatch?.createdAt
                  ? new Date(activeJobForDispatch.createdAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : 'Today'}
              </span>
            </div>

            {/* Customer & Address Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1 border-t border-border/50">
              <div>
                <span className="text-muted block text-[11px] font-medium">Customer & Contact</span>
                <p className="font-bold text-white text-sm">
                  {activeJobForDispatch?.customer?.companyName ||
                    activeJobForDispatch?.customer?.name ||
                    'Unknown Customer'}
                </p>
                {activeJobForDispatch?.customer?.phone && (
                  <a
                    href={`tel:${activeJobForDispatch.customer.phone}`}
                    className="text-primary hover:text-accent inline-flex items-center gap-1.5 text-xs mt-1"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {activeJobForDispatch.customer.phone}
                  </a>
                )}
                <div className="mt-1.5">
                  <Link
                    href="/customers"
                    className="text-[11px] text-sky-400 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Edit Profile in Customer CRM</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              <div>
                <Input
                  label="Service Address (Editable)"
                  placeholder="e.g. 100 North Central Avenue, Phoenix, AZ"
                  value={dispatchServiceAddress}
                  onChange={(e) => setDispatchServiceAddress(e.target.value)}
                />
              </div>
            </div>

            {/* Gate Code & Equipment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/50">
              <div>
                <Input
                  label="Gate / Access / Lockbox Code"
                  placeholder="e.g. #3842 or Keybox 4"
                  value={dispatchGateCode}
                  onChange={(e) => setDispatchGateCode(e.target.value)}
                />
              </div>

              {activeJobForDispatch?.equipment ? (
                <div className="flex flex-col justify-end">
                  <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-300 text-xs font-semibold">
                    <Wrench className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>
                      Unit: <strong className="text-sky-200">{activeJobForDispatch.equipment.name}</strong> ({activeJobForDispatch.equipment.brand})
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Editable Reported Issue / Problem description */}
            <div className="pt-2 border-t border-border/50">
              <Input
                label="Reported Issue & Symptoms (Editable)"
                placeholder="e.g. AC stopped cooling, blowing warm air"
                value={dispatchReportedIssue}
                onChange={(e) => setDispatchReportedIssue(e.target.value)}
              />
            </div>
          </div>

          {/* Urgency & Priority Selector */}
          <div>
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
              Urgency & Priority Level
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setJobPriority('EMERGENCY')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                  jobPriority === 'EMERGENCY'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500 shadow-sm shadow-rose-950'
                    : 'bg-surface border-border text-slate-400 hover:text-white'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-rose-400" />
                Emergency
              </button>
              <button
                type="button"
                onClick={() => setJobPriority('HIGH')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                  jobPriority === 'HIGH'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500 shadow-sm shadow-amber-950'
                    : 'bg-surface border-border text-slate-400 hover:text-white'
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                High Priority
              </button>
              <button
                type="button"
                onClick={() => setJobPriority('NORMAL')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                  jobPriority === 'NORMAL'
                    ? 'bg-primary/20 text-accent border-primary shadow-sm shadow-primary-glow'
                    : 'bg-surface border-border text-slate-400 hover:text-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Standard
              </button>
            </div>
          </div>

          {/* Technician Assignment Section: Status-Aware */}
          {activeJobForDispatch?.status === 'ON_SITE' ||
          activeJobForDispatch?.status === 'EN_ROUTE' ||
          activeJobForDispatch?.status === 'COMPLETED' ? (
            /* Active / Completed Job: Dedicated Field Technician Card */
            <div className="p-3.5 rounded-xl bg-surface border border-border space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-accent" />
                  Assigned Field Technician
                </span>
                {activeJobForDispatch.status !== 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={() => setShowEmergencyReassign(!showEmergencyReassign)}
                    className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 underline underline-offset-2 flex items-center gap-1"
                  >
                    {showEmergencyReassign ? (
                      <>
                        <ChevronUp className="w-3 h-3" />
                        Keep Current Technician
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3 h-3" />
                        Emergency Reassign
                      </>
                    )}
                  </button>
                )}
              </div>

              {selectedTechObj ? (
                <div className="p-3 rounded-xl bg-surface-elevated border border-border flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center font-bold text-accent text-sm">
                      {selectedTechObj.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white text-sm">{selectedTechObj.name}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            activeJobForDispatch.status === 'ON_SITE'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                              : activeJobForDispatch.status === 'EN_ROUTE'
                              ? 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                              : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                          }`}
                        >
                          {activeJobForDispatch.status === 'ON_SITE'
                            ? 'On Site Now'
                            : activeJobForDispatch.status === 'EN_ROUTE'
                            ? 'Traveling to Site'
                            : 'Completed'}
                        </span>
                      </div>
                      <p className="text-xs text-muted">
                        {selectedTechObj.email} {selectedTechObj.phone ? `· ${selectedTechObj.phone}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openTechnicianProfile(selectedTechObj)}
                      className="px-2.5 py-1.5 rounded-lg bg-surface border border-border hover:border-primary text-xs text-primary hover:text-white flex items-center gap-1.5 transition-colors shadow-sm"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Profile</span>
                    </button>
                    {selectedTechObj.phone && (
                      <a
                        href={`tel:${selectedTechObj.phone}`}
                        className="px-2.5 py-1.5 rounded-lg bg-surface border border-border hover:border-emerald-500 text-xs text-slate-200 hover:text-white flex items-center gap-1.5 transition-colors shrink-0"
                      >
                        <Phone className="w-3 h-3 text-emerald-400" />
                        <span className="hidden sm:inline">Call Tech</span>
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted">No technician assigned.</p>
              )}

              {/* Collapsible Emergency Reassign Dropdown */}
              {showEmergencyReassign && (
                <div className="pt-2 border-t border-border space-y-2">
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                    <span>
                      <strong>Caution:</strong> Tech is already {activeJobForDispatch.status === 'ON_SITE' ? 'on-site' : 'traveling'}. Reassigning will notify the current technician to stand down and route a new technician to this location.
                    </span>
                  </div>
                  <select
                    value={assignedTechId}
                    onChange={(e) => setAssignedTechId(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 bg-surface border border-amber-500/50 rounded-xl text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="">-- Choose New Field Technician --</option>
                    <optgroup label="⚡ Certified Field Technicians (Recommended)">
                      {sortedTechnicians
                        .filter((t) => t.role?.slug === 'technician' || t.role?.name?.toLowerCase().includes('tech'))
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            ⚡ {t.name} (Field Technician{t.skills && t.skills.length > 0 ? ` · ${t.skills.slice(0, 2).join(', ')}` : ''})
                          </option>
                        ))}
                    </optgroup>
                    {sortedTechnicians.some((t) => t.role?.slug !== 'technician' && !t.role?.name?.toLowerCase().includes('tech')) && (
                      <optgroup label="👤 Office & Management (Backup Only)">
                        {sortedTechnicians
                          .filter((t) => t.role?.slug !== 'technician' && !t.role?.name?.toLowerCase().includes('tech'))
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              👤 {t.name} ({t.role?.name || 'Office'})
                            </option>
                          ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              )}
            </div>
          ) : (
            /* Standard Technician Selector for Unscheduled / Dispatched Jobs */
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Assign Field Technician *
                </label>
                <span className="text-[11px] text-muted">
                  {sortedTechnicians.filter((t) => t.role?.slug === 'technician').length} certified tech(s) available
                </span>
              </div>
              <select
                value={assignedTechId}
                onChange={(e) => setAssignedTechId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 bg-surface border border-border rounded-xl text-xs text-white focus:outline-none focus:border-primary"
              >
                <option value="">-- Choose Field Technician --</option>
                <optgroup label="⚡ Certified Field Technicians (Recommended)">
                  {sortedTechnicians
                    .filter((t) => t.role?.slug === 'technician' || t.role?.name?.toLowerCase().includes('tech'))
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        ⚡ {t.name} (Field Technician{t.skills && t.skills.length > 0 ? ` · ${t.skills.slice(0, 2).join(', ')}` : ''})
                      </option>
                    ))}
                </optgroup>
                {sortedTechnicians.some((t) => t.role?.slug !== 'technician' && !t.role?.name?.toLowerCase().includes('tech')) && (
                  <optgroup label="👤 Office & Management (Backup Only)">
                    {sortedTechnicians
                      .filter((t) => t.role?.slug !== 'technician' && !t.role?.name?.toLowerCase().includes('tech'))
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          👤 {t.name} ({t.role?.name || 'Office'})
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>

              {selectedTechObj && (
                <div className="mt-2 p-2.5 rounded-xl bg-surface border border-border text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-primary/20 border border-primary/40 flex items-center justify-center font-bold text-accent text-xs">
                        {selectedTechObj.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-semibold text-white">{selectedTechObj.name}</p>
                        <p className="text-[11px] text-muted">
                          {selectedTechObj.email}{' '}
                          {selectedTechObj.phone ? `· ${selectedTechObj.phone}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openTechnicianProfile(selectedTechObj)}
                        className="px-2 py-0.5 rounded-lg bg-surface-elevated hover:bg-surface border border-border text-[11px] font-semibold text-primary flex items-center gap-1 transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Profile</span>
                      </button>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                          selectedTechObj.role?.slug === 'technician'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : 'bg-surface-elevated text-muted border-border'
                        }`}
                      >
                        {selectedTechObj.role?.name || 'Staff'}
                      </span>
                    </div>
                  </div>

                  {selectedTechObj.skills && selectedTechObj.skills.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-border/40">
                      <span className="text-[10px] text-muted font-bold mr-1">Skills:</span>
                      {selectedTechObj.skills.map((s) => (
                        <span key={s} className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-primary/15 text-accent border border-primary/20">
                          ⚡ {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Multi-Technician Support: Additional Crew & Helpers (Multi-Person Crew: 2, 3 or more!) */}
          <div className="p-4 rounded-xl bg-surface border border-border space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-sky-400" />
                  <span>Additional Crew & Helper Technicians (Optional)</span>
                </label>
                <p className="text-[10px] text-muted mt-0.5">
                  Select 1, 2, 3 or more technicians for team installations, large jobs, or apprentice ride-alongs
                </p>
              </div>

              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                  helperTechIds.length === 0
                    ? 'bg-surface-elevated text-slate-400 border-border'
                    : 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                }`}
              >
                {helperTechIds.length === 0
                  ? 'Solo Technician (1 Tech)'
                  : `${helperTechIds.length + 1}-Person Crew Allocated`}
              </span>
            </div>

            {/* Selected Active Helpers Tags */}
            {helperTechIds.length > 0 && (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Assigned Additional Crew ({helperTechIds.length}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {helperTechIds.map((id) => {
                    const tech = technicians.find((t) => t.id === id);
                    if (!tech) return null;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-500/20 text-sky-200 border border-sky-500/30 shadow-sm"
                      >
                        <Users className="w-3 h-3 text-sky-400" />
                        <span>{tech.name}</span>
                        <span className="text-[10px] text-sky-300/80">
                          ({tech.experienceLevel === 'APPRENTICE' ? 'Apprentice' : tech.experienceLevel === 'MASTER_SPECIALIST' ? 'Specialist' : tech.role?.name || 'Tech'})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleHelperTech(id)}
                          className="ml-1 text-sky-300 hover:text-white font-bold text-xs"
                          title="Remove from crew"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Multi-Select Technician Grid */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Click to Add / Remove Crew Members:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {sortedTechnicians
                  .filter((t) => t.id !== assignedTechId)
                  .map((t) => {
                    const isSelected = helperTechIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleToggleHelperTech(t.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 text-xs ${
                          isSelected
                            ? 'bg-sky-500/20 border-sky-500 text-white shadow-sm ring-1 ring-sky-500/40'
                            : 'bg-surface-elevated/60 border-border/80 text-slate-300 hover:bg-surface-elevated hover:border-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                              isSelected
                                ? 'bg-sky-500 text-white'
                                : 'bg-primary/10 text-primary border border-primary/20'
                            }`}
                          >
                            {isSelected ? '✓' : t.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold truncate text-xs">{t.name}</p>
                            <p className="text-[10px] text-muted truncate">
                              {t.experienceLevel === 'APPRENTICE'
                                ? 'Apprentice'
                                : t.experienceLevel === 'MASTER_SPECIALIST'
                                ? '⭐ Specialist'
                                : t.role?.name || 'Technician'}
                              {t.skills && t.skills.length > 0 ? ` · ${t.skills.slice(0, 2).join(', ')}` : ''}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 border ${
                            isSelected
                              ? 'bg-sky-500 text-white border-sky-400'
                              : 'bg-surface text-slate-400 border-border'
                          }`}
                        >
                          {isSelected ? 'Added' : '+ Add'}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Crew Allocation Summary */}
            {helperTechIds.length > 0 && (
              <div className="p-3 rounded-lg bg-sky-500/10 border border-sky-500/25 text-[11px] text-sky-200 flex items-start gap-2.5">
                <Users className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-bold text-white">
                    {helperTechIds.length + 1}-Person Crew Configured:{' '}
                  </span>
                  <span>
                    <strong className="text-white">{selectedTechObj?.name || 'Lead Tech'}</strong> will lead diagnostics, safety compliance, and customer sign-off. Supported on-site by{' '}
                    <strong className="text-sky-300">
                      {technicians
                        .filter((t) => helperTechIds.includes(t.id))
                        .map((t) => t.name)
                        .join(', ')}
                    </strong>
                    . All crew members will be synced on the dispatch board and mobile portal.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Scheduled Arrival Window Section: Status-Aware */}
          {activeJobForDispatch?.status === 'ON_SITE' ||
          activeJobForDispatch?.status === 'EN_ROUTE' ||
          activeJobForDispatch?.status === 'COMPLETED' ? (
            /* Active / Completed Job: Locked Read-Only Confirmation Card */
            <div className="p-3.5 rounded-xl bg-surface border border-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-accent" />
                  {activeJobForDispatch.status === 'ON_SITE'
                    ? 'Arrival Window (Fulfilled)'
                    : activeJobForDispatch.status === 'EN_ROUTE'
                    ? 'Arrival Window (In Transit)'
                    : 'Arrival Window (Concluded)'}
                </span>
                <span
                  className={`text-[11px] font-semibold flex items-center gap-1.5 ${
                    activeJobForDispatch.status === 'ON_SITE'
                      ? 'text-emerald-400'
                      : activeJobForDispatch.status === 'EN_ROUTE'
                      ? 'text-sky-400'
                      : 'text-zinc-400'
                  }`}
                >
                  {activeJobForDispatch.status === 'ON_SITE' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Tech Arrived On Site
                    </>
                  ) : activeJobForDispatch.status === 'EN_ROUTE' ? (
                    <>
                      <Truck className="w-3.5 h-3.5" />
                      En Route to Site
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Work Completed
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-elevated border border-border text-xs">
                <div className="flex items-center gap-2 text-white">
                  <CalendarDays className="w-4 h-4 text-primary shrink-0" />
                  <span className="font-semibold">{dispatchDate}</span>
                  <span className="text-muted">·</span>
                  <span className="font-mono text-accent">{jobStartTime} - {jobEndTime}</span>
                </div>
                <span className="text-[11px] text-muted">
                  Appointment Locked
                </span>
              </div>
            </div>
          ) : (
            /* Standard Arrival Window Selector for Unscheduled / Dispatched Jobs */
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Scheduled Arrival Window *
                </label>
                <span className="text-[11px] text-muted">Customer 2-4 hour appointment window</span>
              </div>

              {/* 1-Click Customer Preference Banner */}
              {detectedWindow && (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      <strong>Customer Requested:</strong> {detectedWindow}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const lower = detectedWindow.toLowerCase();
                      if (lower.includes('morning') || lower.includes('8:00')) {
                        setJobStartTime('08:00');
                        setJobEndTime('12:00');
                      } else if (lower.includes('afternoon') || lower.includes('12:00')) {
                        setJobStartTime('12:00');
                        setJobEndTime('16:00');
                      } else if (
                        lower.includes('evening') ||
                        lower.includes('4:00') ||
                        lower.includes('16:00')
                      ) {
                        setJobStartTime('16:00');
                        setJobEndTime('20:00');
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition-colors"
                  >
                    Apply Window
                  </button>
                </div>
              )}

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setJobStartTime('08:00');
                    setJobEndTime('12:00');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    jobStartTime === '08:00' && jobEndTime === '12:00'
                      ? 'bg-primary/20 text-accent border-primary'
                      : 'bg-surface text-slate-300 border-border hover:bg-surface-elevated'
                  }`}
                >
                  Morning (8 AM - 12 PM)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setJobStartTime('12:00');
                    setJobEndTime('16:00');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    jobStartTime === '12:00' && jobEndTime === '16:00'
                      ? 'bg-primary/20 text-accent border-primary'
                      : 'bg-surface text-slate-300 border-border hover:bg-surface-elevated'
                  }`}
                >
                  Afternoon (12 PM - 4 PM)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setJobStartTime('16:00');
                    setJobEndTime('20:00');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    jobStartTime === '16:00' && jobEndTime === '20:00'
                      ? 'bg-primary/20 text-accent border-primary'
                      : 'bg-surface text-slate-300 border-border hover:bg-surface-elevated'
                  }`}
                >
                  Evening (4 PM - 8 PM)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    const startH = String(now.getHours()).padStart(2, '0');
                    const startM = String(now.getMinutes()).padStart(2, '0');
                    const endH = String((now.getHours() + 2) % 24).padStart(2, '0');
                    setJobStartTime(`${startH}:${startM}`);
                    setJobEndTime(`${endH}:${startM}`);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 transition-colors"
                >
                  ⚡ ASAP (Next 2 Hours)
                </button>
              </div>

              {/* Date and Time Window Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-bold text-muted block mb-1">
                    Dispatch Date
                  </label>
                  <Input
                    type="date"
                    required
                    value={dispatchDate}
                    onChange={(e) => setDispatchDate(e.target.value)}
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-muted block mb-1">
                    Start Window
                  </label>
                  <Input
                    type="time"
                    required
                    value={jobStartTime}
                    onChange={(e) => setJobStartTime(e.target.value)}
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-muted block mb-1">
                    End Window
                  </label>
                  <Input
                    type="time"
                    required
                    value={jobEndTime}
                    onChange={(e) => setJobEndTime(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Special Technician Field Instructions */}
          <div>
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
              Special Technician Field Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={jobNotes}
              onChange={(e) => setJobNotes(e.target.value)}
              placeholder="e.g. Check rooftop disconnect breaker first, customer will leave side gate unlocked."
              className="w-full px-3.5 py-2.5 bg-surface border border-border rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-primary resize-none"
            />
            <p className="text-[11px] text-muted mt-1">
              Will be instantly visible to the technician on their Mobile Field Portal.
            </p>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-border gap-2 flex-wrap">
            <div className="text-[11px] text-muted hidden sm:flex items-center gap-1.5">
              {activeJobForDispatch?.status === 'ON_SITE' ? (
                <span className="text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Real-time updates sync directly to technician.
                </span>
              ) : activeJobForDispatch?.status === 'EN_ROUTE' ? (
                <span className="text-sky-400 font-medium flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5" />
                  Access codes will be accessible upon tech arrival.
                </span>
              ) : activeJobForDispatch?.status === 'COMPLETED' ? (
                <span className="text-zinc-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Work order history archived.
                </span>
              ) : (
                <span>Sends live SMS tracking notification to customer upon dispatch.</span>
              )}
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <Button type="button" variant="ghost" onClick={() => setIsDispatchModalOpen(false)}>
                {activeJobForDispatch?.status === 'COMPLETED' ? 'Close' : 'Cancel'}
              </Button>

              {/* Status Quick-Progression Buttons in Footer */}
              {activeJobForDispatch?.status === 'ON_SITE' && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!activeJobForDispatch) return;
                    await handleUpdateStatus(activeJobForDispatch.id, 'COMPLETED');
                    setIsDispatchModalOpen(false);
                  }}
                  disabled={updatingJobId === activeJobForDispatch?.id}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-md shadow-emerald-950/40 disabled:opacity-50"
                >
                  {updatingJobId === activeJobForDispatch?.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  Complete Work Order
                </button>
              )}

              {activeJobForDispatch?.status === 'EN_ROUTE' && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!activeJobForDispatch) return;
                    await handleUpdateStatus(activeJobForDispatch.id, 'ON_SITE');
                    setIsDispatchModalOpen(false);
                  }}
                  disabled={updatingJobId === activeJobForDispatch?.id}
                  className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-md shadow-blue-950/40 disabled:opacity-50"
                >
                  {updatingJobId === activeJobForDispatch?.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wrench className="w-3.5 h-3.5" />
                  )}
                  Mark On Site
                </button>
              )}

              {activeJobForDispatch?.status !== 'COMPLETED' && (
                <Button
                  type="submit"
                  isLoading={isSubmitting}
                  className="bg-primary hover:bg-primary-hover shadow-lg shadow-primary-glow font-bold text-xs"
                >
                  {activeJobForDispatch?.status === 'ON_SITE' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                      Save Work Details
                    </>
                  ) : activeJobForDispatch?.status === 'EN_ROUTE' ? (
                    <>
                      <Truck className="w-3.5 h-3.5 mr-1.5" />
                      Save Access & Notes
                    </>
                  ) : activeJobForDispatch?.status === 'UNSCHEDULED' ? (
                    <>
                      <Truck className="w-3.5 h-3.5 mr-1.5" />
                      Confirm Dispatch
                    </>
                  ) : (
                    <>
                      <Truck className="w-3.5 h-3.5 mr-1.5" />
                      Update & Reassign
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* Mid-Job Technician Live Check-In Feed Modal */}
      <Modal
        isOpen={isCheckInDrawerOpen}
        onClose={() => setIsCheckInDrawerOpen(false)}
        title="🎙️ Mid-Job Technician Live Check-In Feed"
        className="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-card border border-border">
            <div>
              <p className="text-xs text-slate-300 font-medium">
                Elijah autonomously calls on-site technicians to record progress %, roadblocks, and part requests directly into the Schedule Board.
              </p>
              <div className="flex items-center gap-3 mt-2 text-[11px] font-mono">
                <span className="text-slate-400">Total Check-Ins: <strong className="text-white">{checkIns.length}</strong></span>
                <span className="text-slate-400">Urgent Alerts: <strong className={checkIns.some((c) => c.isHelpNeeded) ? 'text-rose-400' : 'text-emerald-400'}>{checkIns.filter((c) => c.isHelpNeeded).length}</strong></span>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setIsCheckInDrawerOpen(false);
                setIsSimulateCheckInOpen(true);
              }}
              className="bg-sky-600 hover:bg-sky-500 text-white text-xs shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 mr-1.5" />
              Simulate Tech Call
            </Button>
          </div>

          {checkIns.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs border border-dashed border-border rounded-xl">
              No technician check-in calls logged yet. Click &quot;Simulate Tech Call&quot; to test the automated triage feed.
            </div>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {checkIns.map((ci) => {
                const isUrgent = ci.isHelpNeeded;
                const hasObstacle = Boolean(ci.challenges);
                return (
                  <div
                    key={ci.id}
                    className={`p-4 rounded-xl border transition-all ${
                      isUrgent
                        ? 'bg-rose-500/10 border-rose-500/40 ring-1 ring-rose-500/30'
                        : hasObstacle
                        ? 'bg-amber-500/10 border-amber-500/30'
                        : 'bg-surface-elevated/70 border-border hover:border-border-hover'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-accent">
                            {ci.jobNumber || 'JOB'}
                          </span>
                          <span className="text-xs font-bold text-white">
                            {ci.technicianName || 'Field Technician'}
                          </span>
                          {isUrgent ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                              🔴 URGENT HELP NEEDED
                            </span>
                          ) : hasObstacle ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              ⚠️ ROADBLOCK REPORTED
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              🟢 ON TRACK
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-slate-300">
                          {ci.jobTitle || 'HVAC Service Call'} {ci.customerName ? `· ${ci.customerName}` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-sm font-black text-white font-mono">{ci.progress}%</span>
                        <span className="text-[10px] text-slate-500 block font-mono">
                          {new Date(ci.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-800 rounded-full h-1.5 my-2.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isUrgent
                            ? 'bg-rose-500'
                            : hasObstacle
                            ? 'bg-amber-400'
                            : 'bg-gradient-to-r from-emerald-500 to-sky-400'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, parseInt(ci.progress) || 0))}%` }}
                      />
                    </div>

                    {/* Reported Verbal Notes */}
                    {ci.challenges && (
                      <div className="mt-2 p-2 rounded-lg bg-surface/90 border border-border/80 text-xs">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                          Technician Spoken Report:
                        </span>
                        <p className={isUrgent ? 'text-rose-200 font-medium' : 'text-slate-200'}>
                          &quot;{ci.challenges}&quot;
                        </p>
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        {ci.expectedFinishMinutes
                          ? `Estimated Finish: ~${ci.expectedFinishMinutes} minutes`
                          : 'Estimated Finish: On Schedule'}
                      </span>
                      {ci.jobId && (
                        <button
                          onClick={() => {
                            setIsCheckInDrawerOpen(false);
                            triggerCenterScroll(ci.jobId);
                          }}
                          className="text-primary hover:underline font-semibold flex items-center gap-1"
                        >
                          <span>View on Swimlane</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-border flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => setIsCheckInDrawerOpen(false)}>
              Close Feed
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Simulate Technician Check-In Call */}
      <Modal
        isOpen={isSimulateCheckInOpen}
        onClose={() => setIsSimulateCheckInOpen(false)}
        title="🎙️ Simulate Mid-Job Technician Check-In Call"
        className="max-w-md"
      >
        <form onSubmit={handleSaveSimulatedCheckIn} className="space-y-4">
          <p className="text-xs text-muted">
            Test Elijah&apos;s automated voice check-in service. Submitting this records real progress notes, calculates completion ETA, and triggers dispatcher notifications.
          </p>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-white block">Select Active Work Order</label>
            <select
              value={simulateJobId}
              onChange={(e) => setSimulateJobId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs text-white focus:outline-none focus:border-primary"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.jobNumber || 'JOB'} · {j.title} ({j.technician?.name || 'Unassigned'})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-white">Job Completion %</label>
              <span className="font-mono text-xs font-bold text-primary">{simulateProgress}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={simulateProgress}
              onChange={(e) => setSimulateProgress(Number(e.target.value))}
              className="w-full accent-primary cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>10% (Diagnosing)</span>
              <span>50% (Mid-Repair)</span>
              <span>100% (Complete)</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-white block">Technician Verbal Report / Parts Needed</label>
            <textarea
              value={simulateChallenges}
              onChange={(e) => setSimulateChallenges(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs text-white focus:outline-none focus:border-primary placeholder:text-slate-600 resize-none"
              placeholder="e.g. Replaced 35/5 MFD dual capacitor; testing amp draw on compressor."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-white block">Est. Minutes Remaining</label>
              <Input
                type="number"
                min={5}
                max={180}
                value={simulateFinishMinutes}
                onChange={(e) => setSimulateFinishMinutes(Number(e.target.value))}
                className="text-xs h-9 bg-surface"
              />
            </div>

            <div className="space-y-1.5 flex flex-col justify-end">
              <label className="flex items-center gap-2 p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 cursor-pointer text-xs font-bold text-rose-300">
                <input
                  type="checkbox"
                  checked={simulateIsHelpNeeded}
                  onChange={(e) => setSimulateIsHelpNeeded(e.target.checked)}
                  className="accent-rose-500 rounded"
                />
                <span>Request Manager Help</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsSimulateCheckInOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={isSubmittingCheckIn}
              className="bg-primary hover:bg-primary-hover text-white text-xs font-bold"
            >
              <Sparkles className="w-3.5 h-3.5 mr-1.5" />
              Submit Check-In
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal 5: Technician Profile & Work Order History */}
      <Modal
        isOpen={isTechProfileOpen}
        onClose={() => setIsTechProfileOpen(false)}
        title={`Technician Profile — ${selectedTechForProfile?.name || 'Field Technician'}`}
        description="Review assigned workload, historical completed jobs, skills, and cancellation records."
        maxWidth="2xl"
        className="max-w-3xl"
      >
        <div className="space-y-4">
          {/* Technician Identity & Contact Card */}
          <div className="p-4 rounded-2xl bg-surface border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-primary to-ai flex items-center justify-center text-white font-bold text-lg shadow-lg shrink-0">
                {selectedTechForProfile?.name.charAt(0)}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-white text-base">{selectedTechForProfile?.name}</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/20 text-accent border border-primary/30 uppercase">
                    {selectedTechForProfile?.role?.name || 'Field Technician'}
                  </span>
                  {selectedTechForProfile?.experienceLevel === 'MASTER_SPECIALIST' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      ⭐ Specialist
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs text-muted flex-wrap">
                  <span>{selectedTechForProfile?.email}</span>
                  {selectedTechForProfile?.phone && (
                    <>
                      <span>·</span>
                      <a
                        href={`tel:${selectedTechForProfile.phone}`}
                        className="text-primary hover:text-accent font-semibold flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3 text-emerald-400" />
                        {selectedTechForProfile.phone}
                      </a>
                    </>
                  )}
                </div>

                {/* Skills tags */}
                {selectedTechForProfile?.skills && selectedTechForProfile.skills.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    <span className="text-[10px] text-muted font-bold">Skills:</span>
                    {selectedTechForProfile.skills.map((s) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/15 text-accent border border-primary/20"
                      >
                        ⚡ {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {selectedTechForProfile?.phone && (
              <a
                href={`tel:${selectedTechForProfile.phone}`}
                className="px-3 py-2 rounded-xl bg-surface-elevated border border-border hover:border-primary text-xs font-bold text-white flex items-center gap-2 transition-colors self-start sm:self-auto shrink-0 shadow-sm"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-400" />
                <span>Call Technician</span>
              </a>
            )}
          </div>

          {/* Work Orders Lifetime Stats Row */}
          {(() => {
            const completedCount = techProfileJobs.filter((j) => j.status === 'COMPLETED').length;
            const activeCount = techProfileJobs.filter((j) =>
              ['DISPATCHED', 'EN_ROUTE', 'ON_SITE', 'SCHEDULED'].includes(j.status)
            ).length;
            const cancelledCount = techProfileJobs.filter((j) => j.status === 'CANCELLED').length;
            const totalCount = techProfileJobs.length;

            return (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-surface border border-border">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-muted uppercase">Completed</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <p className="text-xl font-black text-emerald-400 mt-1">{completedCount}</p>
                  <p className="text-[10px] text-muted mt-0.5">Finished jobs</p>
                </div>

                <div className="p-3 rounded-xl bg-surface border border-border">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-muted uppercase">Active & Assigned</span>
                    <Truck className="w-3.5 h-3.5 text-sky-400" />
                  </div>
                  <p className="text-xl font-black text-sky-400 mt-1">{activeCount}</p>
                  <p className="text-[10px] text-muted mt-0.5">In progress / dispatched</p>
                </div>

                <div className="p-3 rounded-xl bg-surface border border-border">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-muted uppercase">Cancelled</span>
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                  </div>
                  <p className="text-xl font-black text-rose-400 mt-1">{cancelledCount}</p>
                  <p className="text-[10px] text-muted mt-0.5">Cancelled / aborted</p>
                </div>

                <div className="p-3 rounded-xl bg-surface border border-border">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-muted uppercase">Total All-Time</span>
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  </div>
                  <p className="text-xl font-black text-white mt-1">{totalCount}</p>
                  <p className="text-[10px] text-muted mt-0.5">Total assignments</p>
                </div>
              </div>
            );
          })()}

          {/* Filter Tabs & Work Orders List */}
          {(() => {
            const completedCount = techProfileJobs.filter((j) => j.status === 'COMPLETED').length;
            const activeCount = techProfileJobs.filter((j) =>
              ['DISPATCHED', 'EN_ROUTE', 'ON_SITE', 'SCHEDULED'].includes(j.status)
            ).length;
            const cancelledCount = techProfileJobs.filter((j) => j.status === 'CANCELLED').length;
            const totalCount = techProfileJobs.length;

            const filteredJobs = techProfileJobs.filter((j) => {
              if (techJobsFilterTab === 'ACTIVE') {
                return ['DISPATCHED', 'EN_ROUTE', 'ON_SITE', 'SCHEDULED'].includes(j.status);
              }
              if (techJobsFilterTab === 'COMPLETED') {
                return j.status === 'COMPLETED';
              }
              if (techJobsFilterTab === 'CANCELLED') {
                return j.status === 'CANCELLED';
              }
              return true;
            });

            return (
              <div className="space-y-3">
                {/* Tab Pill Buttons */}
                <div className="flex items-center gap-1.5 border-b border-border pb-2 overflow-x-auto text-xs">
                  <button
                    type="button"
                    onClick={() => setTechJobsFilterTab('ALL')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors shrink-0 ${
                      techJobsFilterTab === 'ALL'
                        ? 'bg-primary text-white shadow-sm shadow-primary-glow'
                        : 'text-muted hover:text-white bg-surface'
                    }`}
                  >
                    All Work Orders ({totalCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTechJobsFilterTab('ACTIVE')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors shrink-0 flex items-center gap-1.5 ${
                      techJobsFilterTab === 'ACTIVE'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                        : 'text-muted hover:text-white bg-surface'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                    Active & Assigned ({activeCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTechJobsFilterTab('COMPLETED')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors shrink-0 flex items-center gap-1.5 ${
                      techJobsFilterTab === 'COMPLETED'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'text-muted hover:text-white bg-surface'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Completed ({completedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTechJobsFilterTab('CANCELLED')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors shrink-0 flex items-center gap-1.5 ${
                      techJobsFilterTab === 'CANCELLED'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'text-muted hover:text-white bg-surface'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                    Cancelled ({cancelledCount})
                  </button>
                </div>

                {/* Job Cards List */}
                {isLoadingTechProfile ? (
                  <div className="p-8 text-center text-xs text-muted">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-primary" />
                    Loading work orders for {selectedTechForProfile?.name}...
                  </div>
                ) : filteredJobs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-muted rounded-xl bg-surface border border-border">
                    <p className="font-semibold text-white">No work orders in this category</p>
                    <p className="mt-1">
                      {techJobsFilterTab === 'ACTIVE'
                        ? 'This technician currently has no active or dispatched work orders.'
                        : techJobsFilterTab === 'COMPLETED'
                        ? 'No completed work orders recorded yet for this technician.'
                        : techJobsFilterTab === 'CANCELLED'
                        ? 'Great news! No work orders have been cancelled for this technician.'
                        : 'No work orders found for this technician.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {filteredJobs.map((job) => (
                      <div
                        key={job.id}
                        className="p-3.5 rounded-xl bg-surface border border-border hover:border-border/80 transition-all space-y-2 text-xs"
                      >
                        {/* Header: Job Number + Status + Priority + Date */}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-accent bg-accent/10 px-2 py-0.5 rounded border border-accent/20">
                              {job.jobNumber || 'JOB'}
                            </span>
                            {getStatusBadge(job.status)}
                            {getPriorityBadge(job.priority)}
                          </div>
                          <span className="text-[11px] text-muted flex items-center gap-1">
                            <CalendarDays className="w-3 h-3 text-muted" />
                            {job.scheduledDate
                              ? new Date(job.scheduledDate).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
                              : job.createdAt
                              ? new Date(job.createdAt).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
                              : 'No Date'}
                          </span>
                        </div>

                        {/* Issue & Symptoms */}
                        <div>
                          <p className="font-bold text-white text-sm">
                            {job.reportedIssue || job.title || 'Service Request'}
                          </p>
                        </div>

                        {/* Customer & Location Details */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-300 pt-1 border-t border-border/50 text-[11px]">
                          <div>
                            <span className="text-muted block text-[10px]">Customer:</span>
                            <span className="font-semibold text-white">
                              {job.customer?.companyName || job.customer?.name || 'Customer'}
                            </span>
                            {job.customer?.phone && (
                              <span className="text-muted block">{job.customer.phone}</span>
                            )}
                          </div>
                          <div>
                            <span className="text-muted block text-[10px]">Service Address:</span>
                            <span className="flex items-center gap-1 text-slate-300">
                              <MapPin className="w-3 h-3 text-primary shrink-0" />
                              <span className="truncate">
                                {job.serviceAddress || job.customer?.address || 'On File'}
                              </span>
                            </span>
                          </div>
                        </div>

                        {/* Equipment Tag if available */}
                        {job.equipment && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-300 text-[11px]">
                            <Wrench className="w-3 h-3 text-sky-400 shrink-0" />
                            <span>
                              Unit: <strong>{job.equipment.name}</strong> ({job.equipment.brand})
                            </span>
                          </div>
                        )}

                        {/* Notes if available */}
                        {job.notes && (
                          <div className="p-2 rounded-lg bg-surface-elevated text-[11px] text-slate-300">
                            <span className="text-muted font-bold block text-[10px] mb-0.5">Notes:</span>
                            <p className="line-clamp-2">{job.notes}</p>
                          </div>
                        )}

                        {/* Card Actions Footer */}
                        <div className="flex items-center justify-between pt-2 border-t border-border/50 gap-2 flex-wrap">
                          <div className="flex items-center gap-2 text-[11px] text-muted">
                            {job.status === 'COMPLETED' ? (
                              <span className="text-emerald-400 font-medium flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                Resolved & Archived
                              </span>
                            ) : job.status === 'CANCELLED' ? (
                              <span className="text-rose-400 font-medium flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Cancelled
                              </span>
                            ) : (
                              <>
                                <Clock className="w-3 h-3 text-muted" />
                                <span>
                                  {job.scheduledStart && job.scheduledEnd
                                    ? `${new Date(job.scheduledStart).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })} - ${new Date(job.scheduledEnd).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}`
                                    : 'Window on file'}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-2 ml-auto">
                            {job.status !== 'COMPLETED' && job.status !== 'CANCELLED' && (
                              <Link
                                href={`/track/${job.id}`}
                                target="_blank"
                                className="px-2.5 py-1 rounded-lg bg-surface-elevated hover:bg-surface text-slate-300 hover:text-white border border-border text-[11px] font-semibold flex items-center gap-1 transition-colors"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Track
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setIsTechProfileOpen(false);
                                openDispatchDialog(job);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                                job.status === 'COMPLETED' || job.status === 'CANCELLED'
                                  ? 'bg-surface-elevated hover:bg-surface text-slate-300 hover:text-white border border-border'
                                  : job.status === 'ON_SITE'
                                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30'
                                  : job.status === 'EN_ROUTE'
                                  ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/30'
                                  : 'bg-primary/20 hover:bg-primary/30 text-accent border border-primary/30'
                              }`}
                            >
                              {job.status === 'COMPLETED'
                                ? 'View Details'
                                : job.status === 'CANCELLED'
                                ? 'View Details'
                                : job.status === 'ON_SITE'
                                ? 'Manage Active Job'
                                : job.status === 'EN_ROUTE'
                                ? 'Manage In-Transit'
                                : 'Edit / Reschedule'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Modal Footer */}
          <div className="flex items-center justify-end pt-3 border-t border-border">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsTechProfileOpen(false)}
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function SchedulePage() {
  return (
    <Suspense
      fallback={
        <div className="h-full w-full flex items-center justify-center p-8 text-xs text-muted">
          <Loader2 className="w-5 h-5 animate-spin mr-2 text-primary" />
          Loading schedule board & swimlanes...
        </div>
      }
    >
      <ScheduleContent />
    </Suspense>
  );
}

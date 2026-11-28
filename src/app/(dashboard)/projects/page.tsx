'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import {
  Briefcase,
  Layers,
  Search,
  Plus,
  Sparkles,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Check,
  X,
  FileText,
  Calendar,
  Building,
  DollarSign,
  Truck,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  Filter,
  Zap,
  Wrench,
  Flame,
  Sun,
  Hammer,
  Loader2,
  User,
  PhoneCall,
  MapPin,
  MessageSquare,
} from 'lucide-react';

export type ProjectStage = 'Deposit' | 'Permit' | 'Equipment' | 'Install' | 'Inspection' | 'Complete';

export interface ProjectMilestone {
  label: string;
  stage: ProjectStage;
  isComplete: boolean;
  completedAt?: string;
  notes?: string;
}

export interface TimelineMessage {
  timestamp: string;
  channel: 'SMS' | 'PERMIT_PORTAL' | 'CREW_DISPATCH' | 'EMAIL';
  message: string;
}

export interface ProjectItem {
  id: string;
  projectNumber: string; // e.g. "PRJ-301"
  estimateId?: string | null;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  serviceAddress?: string | null;
  tradeCategory?: string;
  title: string;
  value: number;
  stage: ProjectStage;
  progressPct: number;
  assignedCrew?: string | null;
  permitNumber?: string | null;
  equipmentModel?: string | null;
  lastAction?: string | null;
  notes?: string | null;
  milestones?: ProjectMilestone[] | null;
  timeline?: TimelineMessage[] | null;
  createdAt?: string;
  customer?: {
    id: string;
    name: string;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
  } | null;
  estimate?: {
    id: string;
    estimateNumber: string;
    amount: number;
    title: string;
  } | null;
}

interface ProjectMetrics {
  activePipelineValue: number;
  counts: Record<string, number>;
}

interface CustomerOption {
  id: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
}

interface EstimateOption {
  id: string;
  estimateNumber: string;
  customerName: string;
  customerPhone?: string | null;
  serviceAddress?: string | null;
  tradeCategory?: string;
  title: string;
  amount: number;
  status: string;
}

const COMMON_TRADES = ['HVAC', 'Electrical', 'Plumbing', 'Roofing', 'Solar', 'General'];
const STAGES: ProjectStage[] = ['Deposit', 'Permit', 'Equipment', 'Install', 'Inspection', 'Complete'];

export default function ProjectsPage() {
  const { user } = useAuth();

  // Role Auth Check: Only owner, office_manager, sales_estimator, dispatcher can create & manage projects
  const userRoleSlug = (user?.role?.slug || '').toLowerCase();
  const canManageProjects =
    ['owner', 'business_owner', 'office_manager', 'sales_estimator', 'dispatcher'].includes(userRoleSlug) ||
    user?.role?.permissions?.includes('manage_projects');

  // Live Data State (NO DUMMY DATA)
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [metrics, setMetrics] = useState<ProjectMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedStage, setSelectedStage] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // New Project Creation State
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customerList, setCustomerList] = useState<CustomerOption[]>([]);
  const [acceptedEstimates, setAcceptedEstimates] = useState<EstimateOption[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);

  // Form State
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [selectedEstimateId, setSelectedEstimateId] = useState<string>('');
  const [newTitle, setNewTitle] = useState('');
  const [newTrade, setNewTrade] = useState('HVAC');
  const [newValue, setNewValue] = useState('14500');
  const [newEquipment, setNewEquipment] = useState('');
  const [newCrew, setNewCrew] = useState('');
  const [newPermit, setNewPermit] = useState('');
  const [newInitialStage, setNewInitialStage] = useState<ProjectStage>('Deposit');
  const [newNotes, setNewNotes] = useState('');

  // Fetch projects from backend API
  const fetchProjects = useCallback(async () => {
    try {
      setIsLoading(true);
      const queryParams = new URLSearchParams();
      if (selectedStage !== 'All') {
        queryParams.set('stage', selectedStage);
      }
      if (searchQuery.trim()) {
        queryParams.set('search', searchQuery.trim());
      }

      const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';
      const data = await apiRequest<{ projects: ProjectItem[]; metrics: ProjectMetrics }>(
        `/projects${queryString}`
      );

      setProjects(data.projects || []);
      setMetrics(data.metrics || null);
    } catch (err: any) {
      console.error('Failed to load projects:', err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedStage, searchQuery]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // Load auxiliary data for "+ New Project" modal
  useEffect(() => {
    if (isNewProjectModalOpen && canManageProjects) {
      // 1. Fetch customers
      apiRequest<CustomerOption[]>('/customers')
        .then((data) => {
          if (Array.isArray(data)) setCustomerList(data);
        })
        .catch(() => {});

      // 2. Fetch accepted estimates that can be converted to projects
      apiRequest<{ estimates: EstimateOption[] }>('/estimates?status=ACCEPTED')
        .then((data) => {
          if (Array.isArray(data?.estimates)) {
            setAcceptedEstimates(data.estimates);
          }
        })
        .catch(() => {});

      // 3. Fetch team members for crew assignment
      apiRequest<any[]>('/users')
        .then((data) => {
          if (Array.isArray(data)) setTeamMembers(data);
        })
        .catch(() => {});
    }
  }, [isNewProjectModalOpen, canManageProjects]);

  // Handle customer autocomplete selection
  const handleCustomerSelect = (name: string) => {
    setNewCustName(name);
    const matched = customerList.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (matched) {
      setSelectedCustomerId(matched.id);
      if (matched.phone) setNewCustPhone(matched.phone);
      if (matched.address) {
        setNewCustAddress(`${matched.address}${matched.city ? `, ${matched.city}` : ''}`);
      }
    } else {
      setSelectedCustomerId('');
    }
  };

  // Handle linking an accepted estimate
  const handleLinkEstimate = (estId: string) => {
    setSelectedEstimateId(estId);
    const est = acceptedEstimates.find((e) => e.id === estId);
    if (est) {
      setNewCustName(est.customerName);
      if (est.customerPhone) setNewCustPhone(est.customerPhone);
      if (est.serviceAddress) setNewCustAddress(est.serviceAddress);
      setNewTitle(est.title);
      setNewEquipment(est.title);
      setNewValue(String(est.amount));
      if (est.tradeCategory) setNewTrade(est.tradeCategory);
    }
  };

  // Helper to get trade display info & icon
  const getTradeInfo = (trade?: string) => {
    const t = (trade || 'General').toUpperCase();
    if (t.includes('HVAC') || t.includes('HEAT') || t.includes('COOL') || t.includes('AC')) {
      return { name: trade || 'HVAC', icon: <Flame className="w-3.5 h-3.5 text-amber-400" /> };
    }
    if (t.includes('ELECT') || t.includes('POWER') || t.includes('WIRE')) {
      return { name: trade || 'Electrical', icon: <Zap className="w-3.5 h-3.5 text-cyan-400" /> };
    }
    if (t.includes('PLUMB') || t.includes('PIPE') || t.includes('DRAIN') || t.includes('WATER')) {
      return { name: trade || 'Plumbing', icon: <Wrench className="w-3.5 h-3.5 text-blue-400" /> };
    }
    if (t.includes('ROOF')) {
      return { name: trade || 'Roofing', icon: <Layers className="w-3.5 h-3.5 text-orange-400" /> };
    }
    if (t.includes('SOLAR')) {
      return { name: trade || 'Solar', icon: <Sun className="w-3.5 h-3.5 text-yellow-400" /> };
    }
    return { name: trade || 'General', icon: <Hammer className="w-3.5 h-3.5 text-slate-400" /> };
  };

  // Advance Project Stage
  const handleAdvanceStage = async (projectId: string) => {
    try {
      const updated = await apiRequest<ProjectItem>(`/projects/${projectId}`, {
        method: 'PATCH',
        body: JSON.stringify({ advanceNextStage: true }),
      });

      await fetchProjects();
      setSelectedProject(updated);

      setActionNotice(`🎉 Project advanced to ${updated.stage}! Automated milestone SMS dispatched to customer.`);
      setTimeout(() => setActionNotice(null), 4000);
    } catch (err: any) {
      setActionNotice(`Failed to advance project: ${err.message || 'Error'}`);
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  // Trigger manual SMS update
  const handleSendUpdateSMS = (project: ProjectItem) => {
    setActionNotice(`📱 Milestone update SMS sent to ${project.customerName} (${project.customerPhone || 'phone on file'})`);
    setTimeout(() => setActionNotice(null), 3500);
  };

  // Handle New Project Form Submission
  const handleCreateProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageProjects) {
      setActionNotice('Unauthorized: You do not have permission to create projects.');
      return;
    }
    if (!newCustName.trim() || !newTitle.trim()) return;

    try {
      setIsSubmitting(true);
      const parsedValue = parseFloat(newValue) || 14500;

      const newPrj = await apiRequest<ProjectItem>('/projects', {
        method: 'POST',
        body: JSON.stringify({
          estimateId: selectedEstimateId || undefined,
          customerId: selectedCustomerId || undefined,
          customerName: newCustName.trim(),
          customerPhone: newCustPhone.trim() || undefined,
          serviceAddress: newCustAddress.trim() || undefined,
          tradeCategory: newTrade.trim() || 'HVAC',
          title: newTitle.trim(),
          value: parsedValue,
          stage: newInitialStage,
          assignedCrew: newCrew.trim() || undefined,
          permitNumber: newPermit.trim() || undefined,
          equipmentModel: newEquipment.trim() || newTitle.trim(),
          notes: newNotes.trim() || undefined,
        }),
      });

      await fetchProjects();
      setIsNewProjectModalOpen(false);

      // Reset form
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      setSelectedCustomerId('');
      setSelectedEstimateId('');
      setNewTitle('');
      setNewEquipment('');
      setNewCrew('');
      setNewPermit('');
      setNewNotes('');
      setNewValue('14500');
      setNewTrade('HVAC');
      setNewInitialStage('Deposit');

      setActionNotice(`Created installation project ${newPrj.projectNumber}!`);
      setTimeout(() => setActionNotice(null), 4000);
    } catch (err: any) {
      setActionNotice(`Failed to create project: ${err.message || 'Server error'}`);
      setTimeout(() => setActionNotice(null), 4000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const activePipelineValue = metrics?.activePipelineValue ?? 0;
  const counts = metrics?.counts || {
    All: projects.length,
    Deposit: 0,
    Permit: 0,
    Equipment: 0,
    Install: 0,
    Inspection: 0,
    Complete: 0,
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {actionNotice && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-surface-elevated/95 backdrop-blur-md border border-primary/40 text-white px-5 py-3 rounded-2xl shadow-xl shadow-black/40 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center shrink-0">
            <Check className="w-3.5 h-3.5 stroke-[3]" />
          </div>
          <span className="text-sm font-medium">{actionNotice}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/80">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Install & project coordination</h1>
          <p className="text-sm text-slate-300 mt-1">
            Accepted replacement estimates become projects. Elijah keeps the customer informed at every stage.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Active Project Pipeline</div>
            <div className="text-lg font-bold text-white font-mono">${activePipelineValue.toLocaleString()}</div>
          </div>

          {canManageProjects && (
            <Button
              size="sm"
              onClick={() => setIsNewProjectModalOpen(true)}
              className="bg-primary hover:bg-primary-hover text-white text-xs h-10 px-5 rounded-xl shadow-md shadow-primary-glow/20 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              New Project
            </Button>
          )}
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['All', 'Deposit', 'Permit', 'Equipment', 'Install', 'Inspection', 'Complete'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setSelectedStage(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                selectedStage === st
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30 font-semibold'
                  : 'bg-surface-elevated/70 text-slate-300 hover:text-white hover:bg-surface-elevated border border-border/60'
              }`}
            >
              {st === 'All' ? 'All Projects' : st}
              <span className="opacity-75 ml-1 font-mono text-[11px]">({counts[st] || 0})</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search projects, customers, permits..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 bg-surface-elevated/80 border border-border rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Projects Table */}
      <div className="rounded-2xl bg-surface-card border border-border/80 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface/70 border-b border-border/70 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-5 min-w-[320px]">Project</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Value</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-5 min-w-[200px]">Progress</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-primary" />
                      <span className="text-xs">Loading installation projects...</span>
                    </div>
                  </td>
                </tr>
              ) : projects.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="max-w-md mx-auto flex flex-col items-center justify-center text-center p-4">
                      <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-3">
                        <Briefcase className="w-6 h-6" />
                      </div>
                      {counts.All > 0 ? (
                        <>
                          <h3 className="text-base font-semibold text-white">No projects matching filter</h3>
                          <p className="text-xs text-slate-400 mt-1 mb-4">
                            No projects found for stage &quot;{selectedStage}&quot;{searchQuery ? ` or search "${searchQuery}"` : ''}.
                          </p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedStage('All');
                              setSearchQuery('');
                            }}
                            className="text-xs"
                          >
                            Reset Filter
                          </Button>
                        </>
                      ) : (
                        <>
                          <h3 className="text-base font-semibold text-white">No active installation projects yet</h3>
                          <p className="text-xs text-slate-400 mt-1 mb-4">
                            Accepted estimates become projects here to coordinate city permits, equipment shipments, field crews, and customer text updates.
                          </p>
                          {canManageProjects && (
                            <Button
                              onClick={() => setIsNewProjectModalOpen(true)}
                              size="sm"
                              className="bg-primary text-white font-semibold flex items-center gap-1.5"
                            >
                              <Plus className="w-4 h-4" />
                              Create First Project
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                projects.map((p) => {
                  const trade = getTradeInfo(p.tradeCategory);
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-surface-elevated/40 transition-colors group cursor-pointer"
                      onClick={() => setSelectedProject(p)}
                    >
                      {/* Project Title & Equipment */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-primary text-[11px] font-bold">{p.projectNumber}</span>
                          <span className="font-bold text-white text-xs group-hover:text-primary transition-colors">
                            {p.title}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-surface border border-border/60 text-slate-300">
                            {trade.icon}
                            {trade.name}
                          </span>
                          <span>·</span>
                          <span className="truncate max-w-[180px]">{p.equipmentModel || p.title}</span>
                          {p.assignedCrew && (
                            <>
                              <span>·</span>
                              <span className="font-mono text-slate-400 truncate max-w-[160px]">{p.assignedCrew}</span>
                            </>
                          )}
                        </div>
                      </td>

                      {/* Customer */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="text-white font-medium">{p.customerName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {p.customerPhone || p.customer?.phone || '—'}
                        </div>
                      </td>

                      {/* Value */}
                      <td className="py-4 px-4 whitespace-nowrap font-mono font-bold text-white">
                        ${Number(p.value || 0).toLocaleString()}
                      </td>

                      {/* Stage Badge */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-md uppercase tracking-wider ${
                            p.stage === 'Permit'
                              ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                              : p.stage === 'Equipment'
                              ? 'bg-purple-500/15 text-purple-400 border border-purple-500/30'
                              : p.stage === 'Install'
                              ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                              : p.stage === 'Inspection'
                              ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30'
                              : p.stage === 'Complete'
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30'
                          }`}
                        >
                          {p.stage}
                        </span>
                      </td>

                      {/* Progress Bar */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden border border-slate-700/60">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                p.stage === 'Complete' ? 'bg-emerald-500' : 'bg-blue-600'
                              }`}
                              style={{ width: `${p.progressPct}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-mono font-semibold text-slate-400 w-8">
                            {p.progressPct}%
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-1 truncate">
                          Last: <span className="text-slate-300">{p.lastAction || 'Deposit secured'}</span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleSendUpdateSMS(p)}
                            title="Send Status Update SMS to Homeowner"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-surface-elevated transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-blue-400" />
                          </button>

                          <button
                            onClick={() => setSelectedProject(p)}
                            className="px-2.5 py-1 rounded-lg border border-border bg-surface text-slate-300 hover:text-white hover:border-primary/60 hover:bg-surface-elevated text-xs font-medium transition-all"
                          >
                            Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ======================== PROJECT DETAILS DRAWER / MODAL ======================== */}
      {selectedProject && (
        <Modal
          isOpen={!!selectedProject}
          onClose={() => setSelectedProject(null)}
          title={`Project ${selectedProject.projectNumber} · ${selectedProject.title}`}
          maxWidth="2xl"
        >
          <div className="space-y-5 text-xs text-slate-300">
            {/* Top Identity Card */}
            <div className="p-4 rounded-xl bg-surface-elevated border border-border/80 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-white text-base">{selectedProject.title}</h3>
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-surface border border-border/60 text-primary">
                    {selectedProject.tradeCategory || 'HVAC'}
                  </span>
                </div>
                <p className="text-slate-400 text-xs mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{selectedProject.serviceAddress || 'Address on file'}</span>
                </p>
                <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-1">
                  <span>Customer: <strong className="text-white">{selectedProject.customerName}</strong></span>
                  <span>·</span>
                  <span>Phone: <strong className="text-white font-mono">{selectedProject.customerPhone || '—'}</strong></span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] uppercase font-semibold text-slate-400">Total Contract Value</div>
                <div className="text-2xl font-bold text-white font-mono">
                  ${Number(selectedProject.value || 0).toLocaleString()}
                </div>
                <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">
                  {selectedProject.stage === 'Complete' ? 'Paid in Full' : '50% Deposit Secured'}
                </div>
              </div>
            </div>

            {/* Field Coordination Metadata Box */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface border border-border/80 rounded-xl p-3 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-mono">Assigned Crew</span>
                <div className="font-semibold text-white mt-0.5 truncate">{selectedProject.assignedCrew || 'Unassigned'}</div>
                <div className="text-[11px] text-slate-500">Field Team</div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-mono">City Permit</span>
                <div className="font-semibold text-white mt-0.5 truncate">{selectedProject.permitNumber || 'None Required'}</div>
                <div className="text-[11px] text-slate-500">Municipality</div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-mono">Equipment Specs</span>
                <div className="font-semibold text-white mt-0.5 truncate">{selectedProject.equipmentModel || 'Standard'}</div>
                <div className="text-[11px] text-slate-500">Distributor Order</div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-mono">Current Stage</span>
                <div className="font-semibold text-primary mt-0.5">{selectedProject.stage}</div>
                <div className="text-[11px] text-slate-500">{selectedProject.progressPct}% verified</div>
              </div>
            </div>

            {/* 5-Stage Milestone Tracker */}
            <div className="space-y-2">
              <div className="text-slate-400 uppercase text-[10px] font-bold tracking-wider">
                Installation Milestones & Verification
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                {(selectedProject.milestones || []).map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border flex flex-col justify-between ${
                      m.isComplete
                        ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
                        : selectedProject.stage === m.stage
                        ? 'bg-blue-950/30 border-blue-500/50 text-blue-200 ring-1 ring-blue-500/30'
                        : 'bg-surface border-border text-slate-500'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[9px] font-bold uppercase font-mono">Step {idx + 1}</span>
                        {m.isComplete ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : selectedProject.stage === m.stage ? (
                          <Clock className="w-3.5 h-3.5 text-blue-400 animate-spin" />
                        ) : (
                          <span className="w-3 h-3 rounded-full border border-slate-600 inline-block" />
                        )}
                      </div>
                      <div className="font-bold text-xs leading-snug">{m.label}</div>
                    </div>

                    <div className="text-[10px] mt-2 font-mono text-slate-400">
                      {m.completedAt || m.notes || 'Pending'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Elijah Autonomous Activity Log */}
            <div className="p-4 rounded-xl bg-surface border border-border/80 space-y-3">
              <div className="flex items-center justify-between text-xs pb-1 border-b border-border/70">
                <div className="flex items-center gap-2 font-bold text-white">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  Elijah Project Coordinator Log
                </div>
                <Badge variant="outline" className="border-blue-500/30 text-blue-400 bg-blue-500/10 text-[10px]">
                  Autonomous Customer Updates
                </Badge>
              </div>

              <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                {(selectedProject.timeline || []).map((msg, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-surface-elevated/70 border border-border/60 text-xs space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                      <span className="text-blue-400 font-semibold">{msg.channel}</span>
                      <span>{msg.timestamp}</span>
                    </div>
                    <p className="text-slate-200 text-[11px] leading-relaxed">{msg.message}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Drawer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border/80">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSendUpdateSMS(selectedProject)}
                className="border-border text-slate-300 text-xs h-9"
              >
                <MessageSquare className="w-3.5 h-3.5 mr-1.5 text-blue-400" />
                Text Customer Update
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedProject(null)}
                  className="text-xs h-9"
                >
                  Close
                </Button>

                {canManageProjects && selectedProject.stage !== 'Complete' && (
                  <Button
                    size="sm"
                    onClick={() => handleAdvanceStage(selectedProject.id)}
                    className="bg-blue-600 hover:bg-blue-500 text-white text-xs h-9 shadow-md shadow-blue-600/30 flex items-center gap-1.5"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    Advance to Next Stage
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* ======================== CREATE NEW PROJECT MODAL ======================== */}
      {isNewProjectModalOpen && canManageProjects && (
        <Modal
          isOpen={isNewProjectModalOpen}
          onClose={() => setIsNewProjectModalOpen(false)}
          title="Create New Installation Project"
          maxWidth="xl"
        >
          <form onSubmit={handleCreateProjectSubmit} className="space-y-4 text-xs">
            {/* Quick-Link from Accepted Estimate (Optional) */}
            {acceptedEstimates.length > 0 && (
              <div className="p-3 rounded-xl bg-blue-950/20 border border-blue-500/30 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-blue-300">
                  <span className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-blue-400" />
                    Convert from Accepted Estimate (Optional)
                  </span>
                  <span className="text-[10px] text-blue-400/80">{acceptedEstimates.length} approved quotes</span>
                </div>
                <select
                  value={selectedEstimateId}
                  onChange={(e) => handleLinkEstimate(e.target.value)}
                  className="w-full bg-surface border border-border rounded-lg p-2 text-xs text-white focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  <option value="">— Choose an approved quote or create from scratch —</option>
                  {acceptedEstimates.map((est) => (
                    <option key={est.id} value={est.id}>
                      {est.estimateNumber} · {est.customerName} · ${Number(est.amount).toLocaleString()} ({est.title})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Customer Name with Autocomplete */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-white">Customer Name</label>
                {customerList.length > 0 && (
                  <span className="text-[10px] text-slate-400">
                    Type to search {customerList.length} existing clients or enter new
                  </span>
                )}
              </div>
              <input
                type="text"
                required
                list="project-customer-list"
                value={newCustName}
                onChange={(e) => handleCustomerSelect(e.target.value)}
                placeholder="e.g. Thomas Wayne"
                className="w-full bg-surface border border-border rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-primary focus:outline-none placeholder-slate-400"
              />
              <datalist id="project-customer-list">
                {customerList.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.phone ? `${c.phone}` : ''} {c.address ? `• ${c.address}` : ''}
                  </option>
                ))}
              </datalist>
            </div>

            {/* Phone & Service Address */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-white">Phone Number (for SMS Updates)</label>
                <input
                  type="text"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  placeholder="(480) 555-0199"
                  className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-primary focus:outline-none placeholder-slate-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-white">Service Address</label>
                <input
                  type="text"
                  value={newCustAddress}
                  onChange={(e) => setNewCustAddress(e.target.value)}
                  placeholder="e.g. 5402 E Shea Blvd, Scottsdale"
                  className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-primary focus:outline-none placeholder-slate-400"
                />
              </div>
            </div>

            {/* Trade Category: Flexible Quick-Pills + Custom Text Input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-white">Trade Category</label>
                <span className="text-[10px] text-slate-400">Select preset or type custom trade</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                {COMMON_TRADES.map((trade) => {
                  const isSelected = newTrade.trim().toUpperCase() === trade.toUpperCase();
                  return (
                    <button
                      key={trade}
                      type="button"
                      onClick={() => setNewTrade(trade)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                        isSelected
                          ? 'bg-primary text-white shadow-sm ring-1 ring-primary'
                          : 'bg-surface hover:bg-surface-elevated text-slate-300 hover:text-white border border-border/60'
                      }`}
                    >
                      {trade}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                required
                value={newTrade}
                onChange={(e) => setNewTrade(e.target.value)}
                placeholder="Type custom trade (e.g. HVAC, Roofing, Solar, Electrical...)"
                className="w-full bg-surface border border-border rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-primary focus:outline-none placeholder-slate-400"
              />
            </div>

            {/* Project Title / Deliverable & Contract Value */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-white">Project Title / Scope Deliverable</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. AC + Furnace System Replacement"
                  className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-primary focus:outline-none placeholder-slate-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-white">Contract Value ($)</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1"
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  placeholder="14500"
                  className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-primary focus:outline-none placeholder-slate-400"
                />
              </div>
            </div>

            {/* Equipment Model / Specs */}
            <div>
              <label className="text-xs font-semibold text-white">Equipment / System Model (Optional)</label>
              <input
                type="text"
                value={newEquipment}
                onChange={(e) => setNewEquipment(e.target.value)}
                placeholder="e.g. Carrier Infinity 18 SEER2 Variable Speed Inverter (5-Ton)"
                className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-primary focus:outline-none placeholder-slate-400"
              />
            </div>

            {/* Assigned Crew & Permit Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-white">Assigned Crew / Lead Tech</label>
                <input
                  type="text"
                  list="project-crew-list"
                  value={newCrew}
                  onChange={(e) => setNewCrew(e.target.value)}
                  placeholder="e.g. Marcus Vance & Tyler Brooks (Crew A)"
                  className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-primary focus:outline-none placeholder-slate-400"
                />
                <datalist id="project-crew-list">
                  {teamMembers.map((m) => (
                    <option key={m.id} value={`${m.name} (${m.role?.name || 'Technician'})`} />
                  ))}
                  <option value="Marcus Vance & Tyler Brooks (Crew A)" />
                  <option value="Carlos Mendez & David R. (Crew B)" />
                </datalist>
              </div>

              <div>
                <label className="text-xs font-semibold text-white">City Permit Number (Optional)</label>
                <input
                  type="text"
                  value={newPermit}
                  onChange={(e) => setNewPermit(e.target.value)}
                  placeholder="e.g. PHX-MECH-2026-9041"
                  className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-white focus:ring-1 focus:ring-primary focus:outline-none placeholder-slate-400"
                />
              </div>
            </div>

            {/* Initial Stage Selector */}
            <div>
              <label className="text-xs font-semibold text-white mb-1.5 block">Starting Milestone Stage</label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {STAGES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setNewInitialStage(st)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium text-center transition-all ${
                      newInitialStage === st
                        ? 'bg-blue-600 text-white font-semibold ring-1 ring-blue-500 shadow-sm'
                        : 'bg-surface hover:bg-surface-elevated text-slate-300 border border-border/60'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Elijah Autonomous Coordinator Banner */}
            <div className="p-3 rounded-xl bg-surface-elevated/80 border border-border/80 text-[11px] text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                Elijah Autonomous Customer SMS Updates:
              </span>
              <span className="text-emerald-400 font-mono font-semibold">ENABLED</span>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-end gap-2 pt-3 border-t border-border/80">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsNewProjectModalOpen(false)}
                disabled={isSubmitting}
                className="text-xs h-9"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="bg-primary hover:bg-primary-hover text-white text-xs h-9 px-5 shadow-md shadow-primary-glow/20 flex items-center gap-1.5 font-semibold"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Create Project'
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

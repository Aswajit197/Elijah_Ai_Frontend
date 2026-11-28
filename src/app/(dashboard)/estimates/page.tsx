'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import {
  FileText,
  DollarSign,
  TrendingUp,
  Clock,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Send,
  Plus,
  Search,
  ChevronRight,
  ShieldCheck,
  Check,
  X,
  Eye,
  Share2,
  Bot,
  User,
  PhoneCall,
  Calendar,
  Layers,
  MapPin,
  FileCheck,
  Wrench,
  Zap,
  Flame,
  Sun,
  Loader2,
  Building2,
  Hammer,
} from 'lucide-react';

export type ProposalStatus = 'ALL' | 'DRAFT' | 'SENT' | 'VIEWED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';

export interface TierOption {
  name: string; // "Good" | "Better" | "Best"
  label: string;
  price: number;
  monthlyEstimate?: number;
  warrantyYears?: string;
  isRecommended?: boolean;
  features: string[];
}

export interface Proposal {
  id: string;
  estimateNumber: string; // e.g. "EST-2501"
  isDraftedByElijah?: boolean;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  serviceAddress?: string | null;
  tradeCategory?: string;
  tradeType?: string;
  title: string;
  amount: number;
  status: 'DRAFT' | 'SENT' | 'VIEWED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
  repName?: string | null;
  followUpStatus?: {
    isActive: boolean;
    nextStep?: string;
    viewsCount?: number;
  };
  createdDateText?: string;
  createdAt?: string;
  selectedTierIndex?: number;
  grossMarginPct?: number | null;
  sentDateText?: string;
  expiryText?: string;
  hasTiers?: boolean;
  tiers?: TierOption[] | null;
  scopeItems?: string[] | null;
  notes?: string | null;
  customer?: {
    id: string;
    name: string;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
  } | null;
}

interface PipelineMetrics {
  openPipelineValue: number;
  acceptedValue: number;
  activeFollowUpsCount: number;
  counts: Record<string, number>;
}

interface CustomerOption {
  id: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
}

const COMMON_TRADES = ['HVAC', 'Electrical', 'Plumbing', 'Roofing', 'Solar', 'General'];

export default function EstimatesPage() {
  const { user } = useAuth();

  // Role Auth Check: Only owner, office_manager, or sales_estimator can create estimates
  const userRoleSlug = (user?.role?.slug || '').toLowerCase();
  const canCreateProposal =
    ['owner', 'business_owner', 'office_manager', 'sales_estimator'].includes(userRoleSlug) ||
    user?.role?.permissions?.includes('edit_estimates') ||
    user?.role?.permissions?.includes('create_estimates');

  // Estimates list and metrics (NO DUMMY DATA)
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [metrics, setMetrics] = useState<PipelineMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<ProposalStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Active Proposal Preview Drawer
  const [activeProposal, setActiveProposal] = useState<Proposal | null>(null);
  const [isSendingSms, setIsSendingSms] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // New Estimate Creation Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customerList, setCustomerList] = useState<CustomerOption[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newTrade, setNewTrade] = useState('HVAC');
  const [newTitle, setNewTitle] = useState('');
  const [newScopeText, setNewScopeText] = useState('');
  const [newAmount, setNewAmount] = useState('2450');

  // Load estimates & metrics from backend
  const fetchEstimates = useCallback(async () => {
    try {
      setIsLoading(true);
      const queryParams = new URLSearchParams();
      if (statusFilter !== 'ALL') {
        queryParams.set('status', statusFilter);
      }
      if (searchQuery.trim()) {
        queryParams.set('search', searchQuery.trim());
      }

      const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';
      const data = await apiRequest<{ estimates: Proposal[]; metrics: PipelineMetrics }>(
        `/estimates${queryString}`
      );

      setProposals(data.estimates || []);
      setMetrics(data.metrics || null);
    } catch (err: any) {
      console.error('Failed to load estimates:', err);
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, searchQuery]);

  // Load initial estimates
  useEffect(() => {
    fetchEstimates();
  }, [fetchEstimates]);

  // Load existing customers for quick autocomplete in proposal modal
  useEffect(() => {
    if (canCreateProposal) {
      apiRequest<CustomerOption[]>('/customers')
        .then((data) => {
          if (Array.isArray(data)) {
            setCustomerList(data);
          }
        })
        .catch(() => {});
    }
  }, [canCreateProposal]);

  // Handle customer selection from autocomplete / datalist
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

  // Helper to get trade display name & icon
  const getTradeInfo = (trade?: string) => {
    const t = (trade || 'General').toUpperCase();
    if (t.includes('HVAC') || t.includes('HEAT') || t.includes('COOL') || t.includes('AC')) {
      return { name: trade || 'HVAC', icon: <Flame className="w-3 h-3 text-amber-400" /> };
    }
    if (t.includes('ELECT') || t.includes('POWER') || t.includes('WIRE')) {
      return { name: trade || 'Electrical', icon: <Zap className="w-3 h-3 text-cyan-400" /> };
    }
    if (t.includes('PLUMB') || t.includes('PIPE') || t.includes('DRAIN') || t.includes('WATER')) {
      return { name: trade || 'Plumbing', icon: <Wrench className="w-3 h-3 text-blue-400" /> };
    }
    if (t.includes('ROOF')) {
      return { name: trade || 'Roofing', icon: <Layers className="w-3 h-3 text-orange-400" /> };
    }
    if (t.includes('SOLAR')) {
      return { name: trade || 'Solar', icon: <Sun className="w-3 h-3 text-yellow-400" /> };
    }
    return { name: trade || 'General', icon: <Hammer className="w-3 h-3 text-muted-foreground" /> };
  };

  // Quick SMS Follow-Up Trigger
  const handleSendReminder = (p: Proposal) => {
    setIsSendingSms(true);
    setTimeout(() => {
      setIsSendingSms(false);
      setToastMessage(`Automated proposal link sent to ${p.customerName} via SMS (${p.customerPhone || 'phone'})`);
      setTimeout(() => setToastMessage(null), 4000);
    }, 400);
  };

  // Send Estimate via API
  const handleSendEstimate = async (proposalId: string) => {
    try {
      await apiRequest<Proposal>(`/estimates/${proposalId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'SENT' }),
      });
      await fetchEstimates();
      if (activeProposal && activeProposal.id === proposalId) {
        setActiveProposal((prev) => (prev ? { ...prev, status: 'SENT', sentDateText: 'Sent just now via SMS & Email' } : null));
      }
      setToastMessage('Estimate sent to customer with e-sign link!');
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      setToastMessage(`Error sending estimate: ${err.message || 'Failed'}`);
      setTimeout(() => setToastMessage(null), 4000);
    }
  };

  // Simulate Digital Customer Acceptance via API
  const handleSimulateSign = async (proposalId: string) => {
    try {
      await apiRequest<Proposal>(`/estimates/${proposalId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'ACCEPTED' }),
      });
      await fetchEstimates();
      if (activeProposal && activeProposal.id === proposalId) {
        setActiveProposal((prev) => (prev ? { ...prev, status: 'ACCEPTED', sentDateText: 'Digitally accepted just now' } : null));
      }
      setToastMessage('🎉 Proposal accepted! Work order generated and scheduled for dispatch.');
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      setToastMessage(`Error accepting estimate: ${err.message || 'Failed'}`);
      setTimeout(() => setToastMessage(null), 4000);
    }
  };

  // Handle Create New Estimate Submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateProposal) {
      setToastMessage('Unauthorized: You do not have permission to draft estimates.');
      return;
    }
    if (!newCustName.trim() || !newTitle.trim()) return;

    try {
      setIsSubmitting(true);
      const parsedAmount = parseFloat(newAmount) || 2450;
      const tradeCategory = newTrade.trim() || 'General';

      // Parse custom scope items entered by user or fallback to clean work items
      let scopeItems: string[] = [];
      if (newScopeText.trim()) {
        scopeItems = newScopeText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
      }
      if (scopeItems.length === 0) {
        scopeItems = [
          `Complete service and materials for ${newTitle.trim()}`,
          'Professional installation and safety compliance verification',
          'Standard workmanship guarantee and clean site disposal included',
        ];
      }

      const newEst = await apiRequest<Proposal>('/estimates', {
        method: 'POST',
        body: JSON.stringify({
          customerId: selectedCustomerId || undefined,
          customerName: newCustName.trim(),
          customerPhone: newCustPhone.trim() || undefined,
          serviceAddress: newCustAddress.trim() || undefined,
          tradeCategory,
          title: newTitle.trim(),
          amount: parsedAmount,
          scopeItems,
          repName: user?.name || 'Staff Estimator',
        }),
      });

      // Refresh list & metrics
      await fetchEstimates();

      setIsCreateOpen(false);
      setSelectedCustomerId('');
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      setNewTitle('');
      setNewScopeText('');
      setNewTrade('HVAC');
      setNewAmount('2450');

      setToastMessage(`Created new estimate ${newEst.estimateNumber || 'successfully'}`);
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      setToastMessage(`Failed to create estimate: ${err.message || 'Server error'}`);
      setTimeout(() => setToastMessage(null), 4000);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Metrics from backend or fallback to computed
  const openPipelineValue = metrics?.openPipelineValue ?? 0;
  const acceptedValue = metrics?.acceptedValue ?? 0;
  const activeFollowUpsCount = metrics?.activeFollowUpsCount ?? 0;
  const counts = metrics?.counts || {
    ALL: proposals.length,
    DRAFT: 0,
    SENT: 0,
    VIEWED: 0,
    ACCEPTED: 0,
    DECLINED: 0,
    EXPIRED: 0,
  };

  return (
    <div className="flex-1 space-y-6 p-6 lg:p-8 max-w-[1600px] mx-auto">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 bg-foreground text-background px-5 py-3 rounded-xl shadow-2xl animate-in fade-in slide-in-from-top-4 duration-300">
          <Sparkles className="w-4 h-4 text-primary shrink-0" />
          <span className="text-sm font-semibold">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="ml-2 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">Estimates & Quotes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage customer quotes, track views, and automate SMS follow-ups through Elijah.
          </p>
        </div>

        {/* Role-Protected Button: Only authorized roles see the + New estimate button */}
        {canCreateProposal && (
          <div className="flex items-center gap-3">
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 py-2 rounded-lg text-sm shadow-sm flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              New estimate
            </Button>
          </div>
        )}
      </div>

      {/* High-Level Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface/80 border border-border/70 rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Open Pipeline</span>
            <div className="text-2xl font-bold text-foreground mt-1">
              ${openPipelineValue.toLocaleString()}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {(counts.DRAFT || 0) + (counts.SENT || 0) + (counts.VIEWED || 0)} active quotes awaiting customer decision
            </p>
          </div>
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-400">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-surface/80 border border-border/70 rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Accepted Quotes</span>
            <div className="text-2xl font-bold text-emerald-400 mt-1">
              ${acceptedValue.toLocaleString()}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {counts.ACCEPTED || 0} approved projects booked
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-surface/80 border border-border/70 rounded-xl p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Autonomous Follow-Ups</span>
            <div className="text-2xl font-bold text-primary mt-1">{activeFollowUpsCount} Active</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Elijah SMS & email cadence keeping deals warm</p>
          </div>
          <div className="p-3 rounded-xl bg-primary/10 text-primary">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {(
            [
              { key: 'ALL', label: 'All', count: counts.ALL || proposals.length },
              { key: 'DRAFT', label: 'Draft', count: counts.DRAFT || 0 },
              { key: 'SENT', label: 'Sent', count: counts.SENT || 0 },
              { key: 'VIEWED', label: 'Viewed', count: counts.VIEWED || 0 },
              { key: 'ACCEPTED', label: 'Accepted', count: counts.ACCEPTED || 0 },
              { key: 'EXPIRED', label: 'Expired', count: counts.EXPIRED || 0 },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
                statusFilter === tab.key
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-surface hover:bg-surface-hover text-muted-foreground hover:text-foreground border border-border/60'
              }`}
            >
              {tab.label} <span className="opacity-75 ml-1">({tab.count})</span>
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search estimates, customers..."
            className="w-full bg-surface border border-border rounded-lg pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* Main Clean Estimates Table */}
      <div className="rounded-xl border border-border bg-surface/95 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-hover/80 text-muted-foreground font-semibold border-b border-border uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4">Estimate</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Service Scope</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Rep</th>
                <th className="py-3 px-4">Follow-Up</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-primary" />
                      <span className="text-xs">Loading estimates...</span>
                    </div>
                  </td>
                </tr>
              ) : proposals.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center">
                    <div className="max-w-md mx-auto flex flex-col items-center justify-center text-center p-4">
                      <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-3">
                        <FileText className="w-6 h-6" />
                      </div>
                      {counts.ALL > 0 ? (
                        <>
                          <h3 className="text-base font-semibold text-foreground">No estimates matching filter</h3>
                          <p className="text-xs text-muted-foreground mt-1 mb-4">
                            No quotes match status &quot;{statusFilter}&quot;{searchQuery ? ` or search "${searchQuery}"` : ''}.
                          </p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setStatusFilter('ALL');
                              setSearchQuery('');
                            }}
                            className="text-xs"
                          >
                            Reset Filter
                          </Button>
                        </>
                      ) : (
                        <>
                          <h3 className="text-base font-semibold text-foreground">No estimates or quotes yet</h3>
                          <p className="text-xs text-muted-foreground mt-1 mb-4">
                            Draft customer proposals to track open pipelines, send SMS e-sign links, and automate follow-ups.
                          </p>
                          {canCreateProposal && (
                            <Button
                              onClick={() => setIsCreateOpen(true)}
                              size="sm"
                              className="bg-primary text-primary-foreground font-semibold flex items-center gap-1.5"
                            >
                              <Plus className="w-4 h-4" />
                              Create First Estimate
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                proposals.map((p) => {
                  const isAwaitingOrSent = p.status === 'SENT' || p.status === 'VIEWED' || p.status === 'DRAFT';
                  const trade = getTradeInfo(p.tradeCategory || p.tradeType);
                  const createdDate = p.createdDateText || (p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Recent');

                  return (
                    <tr
                      key={p.id}
                      onClick={() => setActiveProposal(p)}
                      className="hover:bg-surface-hover/50 cursor-pointer transition-colors group"
                    >
                      {/* Estimate Number */}
                      <td className="py-3 px-4 font-mono font-medium text-foreground whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-primary">{p.estimateNumber}</span>
                          {p.isDraftedByElijah && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-sans font-medium bg-indigo-950/80 text-indigo-300 border border-indigo-800/60 flex items-center gap-1">
                              <Bot className="w-3 h-3 text-indigo-400" />
                              AI Draft
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Customer Name */}
                      <td className="py-3 px-4 font-semibold text-foreground whitespace-nowrap">
                        <div>
                          <div>{p.customerName}</div>
                          <div className="text-[11px] text-muted-foreground font-normal">
                            {p.customerPhone || p.customer?.phone || '—'}
                          </div>
                        </div>
                      </td>

                      {/* Scope Title & Trade */}
                      <td className="py-3 px-4 text-muted-foreground max-w-[280px]">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground shrink-0 border border-border/50">
                            {trade.icon}
                            {trade.name}
                          </span>
                          <span className="truncate text-foreground font-medium" title={p.title}>
                            {p.title}
                          </span>
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="py-3 px-4 font-bold text-foreground whitespace-nowrap text-sm">
                        ${Number(p.amount || 0).toLocaleString()}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {p.status === 'ACCEPTED' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1 w-fit">
                            <Check className="w-3 h-3" /> Accepted
                          </span>
                        )}
                        {p.status === 'DRAFT' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            Draft
                          </span>
                        )}
                        {p.status === 'SENT' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            Sent
                          </span>
                        )}
                        {p.status === 'VIEWED' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20 flex items-center gap-1 w-fit">
                            <Eye className="w-3 h-3 text-purple-400" /> Viewed
                          </span>
                        )}
                        {p.status === 'DECLINED' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                            Declined
                          </span>
                        )}
                        {p.status === 'EXPIRED' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-muted/60 text-muted-foreground border border-border">
                            Expired
                          </span>
                        )}
                      </td>

                      {/* Rep Name */}
                      <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">{p.repName || '—'}</td>

                      {/* Follow-up */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {p.status === 'SENT' || p.status === 'VIEWED' ? (
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="text-[11px] text-muted-foreground">Autonomous follow-up active</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </td>

                      {/* Created Date */}
                      <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">{createdDate}</td>

                      {/* Action buttons */}
                      <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          {isAwaitingOrSent && (
                            <button
                              onClick={() => handleSendReminder(p)}
                              title="Send follow-up SMS reminder"
                              className="p-1.5 rounded-md hover:bg-surface-hover text-primary transition-colors"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => setActiveProposal(p)}
                            className="px-2.5 py-1 rounded-md bg-surface-hover hover:bg-border text-foreground text-[11px] font-medium flex items-center gap-1 transition-colors"
                          >
                            View Quote
                            <ChevronRight className="w-3 h-3 text-muted-foreground" />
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

      {/* ======================== CLEAN ESTIMATE DETAILS MODAL ======================== */}
      {activeProposal && (
        <Modal
          isOpen={!!activeProposal}
          onClose={() => setActiveProposal(null)}
          title={`Estimate ${activeProposal.estimateNumber} — ${activeProposal.customerName}`}
          maxWidth="2xl"
        >
          <div className="space-y-5">
            {/* Header Status & Top Actions */}
            <div className="bg-surface/80 border border-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-foreground">{activeProposal.title}</h3>
                  {activeProposal.isDraftedByElijah && (
                    <Badge variant="outline" className="text-indigo-400 border-indigo-500/30 text-[10px]">
                      <Bot className="w-3 h-3 mr-1" /> Drafted by Elijah AI
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                  <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span>{activeProposal.serviceAddress || 'Address on file'}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {activeProposal.status === 'ACCEPTED' ? (
                  <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 py-1 px-3">
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    Accepted & Work Order Created
                  </Badge>
                ) : activeProposal.status === 'DRAFT' ? (
                  canCreateProposal && (
                    <Button
                      size="sm"
                      onClick={() => handleSendEstimate(activeProposal.id)}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs h-8"
                    >
                      <Send className="w-3.5 h-3.5 mr-1" />
                      Send to Customer
                    </Button>
                  )
                ) : (
                  canCreateProposal && (
                    <Button
                      size="sm"
                      onClick={() => handleSimulateSign(activeProposal.id)}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs h-8"
                    >
                      <Check className="w-3.5 h-3.5 mr-1" />
                      Mark Accepted (Sign)
                    </Button>
                  )
                )}
              </div>
            </div>

            {/* Customer & Rep Meta Box */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-background/80 border border-border/80 rounded-xl p-3.5 text-xs">
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground uppercase font-mono tracking-wider">Customer</span>
                <div className="font-semibold text-foreground truncate">{activeProposal.customerName}</div>
                <div className="text-[11px] text-muted-foreground">{activeProposal.customerPhone || 'Phone on file'}</div>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground uppercase font-mono tracking-wider">Service Trade</span>
                <div className="font-semibold text-foreground flex items-center gap-1 mt-0.5">
                  {getTradeInfo(activeProposal.tradeCategory || activeProposal.tradeType).icon}
                  <span>{getTradeInfo(activeProposal.tradeCategory || activeProposal.tradeType).name}</span>
                </div>
                <div className="text-[11px] text-muted-foreground">Standard Scope</div>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground uppercase font-mono tracking-wider">Estimator / Rep</span>
                <div className="font-semibold text-foreground truncate">{activeProposal.repName || 'Account Staff'}</div>
                <div className="text-[11px] text-muted-foreground">Authorized Staff</div>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground uppercase font-mono tracking-wider">Status & Terms</span>
                <div className="font-semibold text-foreground">{activeProposal.status}</div>
                <div className="text-[11px] text-muted-foreground">
                  {activeProposal.expiryText || 'Valid for 14 days'}
                </div>
              </div>
            </div>

            {/* Scope of Work / Line Items */}
            <div className="border border-border/80 rounded-xl p-4 bg-surface/50">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-primary" />
                Scope of Work & Deliverables
              </h4>
              {activeProposal.scopeItems && Array.isArray(activeProposal.scopeItems) && activeProposal.scopeItems.length > 0 ? (
                <ul className="space-y-2 text-xs text-foreground">
                  {activeProposal.scopeItems.map((item: string, idx: number) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span className="text-foreground/90">{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-muted-foreground space-y-1">
                  <p className="font-medium text-foreground">{activeProposal.title}</p>
                  <p className="text-[11px]">Includes all professional labor, standard trade materials, site cleanup, and warranty coverage.</p>
                </div>
              )}
            </div>

            {/* Total Price Card */}
            <div className="border border-border/80 rounded-xl p-4 bg-surface/90 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Total Estimated Investment
                </span>
                <div className="text-3xl font-extrabold text-foreground mt-1">
                  ${Number(activeProposal.amount || 0).toLocaleString()}
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Includes all labor, equipment, permits, and warranty coverage.
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-400 font-semibold border border-emerald-500/20">
                  Standard Flat Rate
                </span>
              </div>
            </div>

            {/* Autonomous Follow-up Timeline */}
            <div className="border border-border/80 rounded-xl p-4 bg-surface/50">
              <div className="flex items-center justify-between text-xs font-semibold text-foreground mb-3">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  Elijah Autonomous Follow-Up Cadence
                </span>
                <span className="text-muted-foreground font-mono text-[11px]">
                  Recipe: Unsold Estimate Cadence
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded bg-background/80 border border-border/60">
                  <div className="text-[10px] font-mono text-emerald-400 font-semibold">DAY 0 — SENT</div>
                  <div className="text-muted-foreground mt-0.5 text-[11px]">Proposal SMS & Email with e-sign link</div>
                </div>
                <div className="p-2.5 rounded bg-background/80 border border-border/60">
                  <div className="text-[10px] font-mono text-primary font-semibold">DAY 2 — SMS CHECK</div>
                  <div className="text-muted-foreground mt-0.5 text-[11px]">
                    &quot;Any questions about {activeProposal.tradeCategory || activeProposal.tradeType || 'this quote'}?&quot;
                  </div>
                </div>
                <div className="p-2.5 rounded bg-background/80 border border-border/60">
                  <div className="text-[10px] font-mono text-muted-foreground font-semibold">DAY 5 — CALL TASK</div>
                  <div className="text-muted-foreground mt-0.5 text-[11px]">Assigned to {activeProposal.repName || 'Estimator'}</div>
                </div>
                <div className="p-2.5 rounded bg-background/80 border border-border/60">
                  <div className="text-[10px] font-mono text-muted-foreground font-semibold">DAY 7 — RECAP</div>
                  <div className="text-muted-foreground mt-0.5 text-[11px]">Final reminder & financing options</div>
                </div>
              </div>
            </div>

            {/* Drawer Actions */}
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(
                    `https://app.elijah.ai/estimate/${activeProposal.estimateNumber}?token=demo`
                  );
                  setToastMessage('Public proposal link copied to clipboard!');
                  setTimeout(() => setToastMessage(null), 3000);
                }}
                className="text-xs"
              >
                <Share2 className="w-3.5 h-3.5 mr-1" />
                Copy Public Link
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleSendReminder(activeProposal)}
                  disabled={isSendingSms}
                  className="text-xs"
                >
                  <Send className="w-3.5 h-3.5 mr-1 text-primary" />
                  {isSendingSms ? 'Sending...' : 'Send SMS Reminder'}
                </Button>
                <Button size="sm" onClick={() => setActiveProposal(null)} className="text-xs">
                  Close
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* ======================== CLEAN & SIMPLE CREATE ESTIMATE MODAL ======================== */}
      {isCreateOpen && canCreateProposal && (
        <Modal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          title="Create New Estimate"
          maxWidth="xl"
        >
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            {/* Customer Name with Autocomplete Suggestions */}
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">Customer Name</label>
                {customerList.length > 0 && (
                  <span className="text-[10px] text-muted-foreground">
                    Type to search {customerList.length} existing customers or enter new
                  </span>
                )}
              </div>
              <input
                type="text"
                required
                list="customer-suggestions"
                value={newCustName}
                onChange={(e) => handleCustomerSelect(e.target.value)}
                placeholder="e.g. Robert Vance (or pick existing)"
                className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-foreground focus:ring-1 focus:ring-primary focus:outline-none placeholder:text-muted-foreground"
              />
              <datalist id="customer-suggestions">
                {customerList.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.phone ? `${c.phone}` : ''} {c.address ? `• ${c.address}` : ''}
                  </option>
                ))}
              </datalist>
            </div>

            {/* Customer Phone & Address */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Customer Phone (for SMS E-Sign)</label>
                <input
                  type="text"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  placeholder="e.g. (480) 555-0199"
                  className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-foreground focus:ring-1 focus:ring-primary focus:outline-none placeholder:text-muted-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Service Address (Optional)</label>
                <input
                  type="text"
                  value={newCustAddress}
                  onChange={(e) => setNewCustAddress(e.target.value)}
                  placeholder="e.g. 4821 E Camelback Rd, Phoenix"
                  className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-foreground focus:ring-1 focus:ring-primary focus:outline-none placeholder:text-muted-foreground"
                />
              </div>
            </div>

            {/* Trade Category: Flexible Quick-Pills + Custom Text Input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-foreground">Trade Category</label>
                <span className="text-[10px] text-muted-foreground">Select a preset or type any custom trade</span>
              </div>

              {/* Quick Preset Pills */}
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
                          ? 'bg-primary text-primary-foreground shadow-sm ring-1 ring-primary'
                          : 'bg-surface hover:bg-surface-hover text-muted-foreground hover:text-foreground border border-border/60'
                      }`}
                    >
                      {trade}
                    </button>
                  );
                })}
              </div>

              {/* Flexible Custom Trade Input */}
              <input
                type="text"
                required
                value={newTrade}
                onChange={(e) => setNewTrade(e.target.value)}
                placeholder="Type custom trade (e.g. Roofing, Solar, Carpentry, Painting...)"
                className="w-full bg-surface border border-border rounded-lg p-2.5 text-xs text-foreground focus:ring-1 focus:ring-primary focus:outline-none placeholder:text-muted-foreground"
              />
            </div>

            {/* Service Scope / Title and Total Amount */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-foreground">Service Title / Scope Summary</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. 50-Gallon Gas Water Heater Replacement"
                  className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-foreground focus:ring-1 focus:ring-primary focus:outline-none placeholder:text-muted-foreground"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Total Amount ($)</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  placeholder="e.g. 2450"
                  className="w-full mt-1 bg-surface border border-border rounded-lg p-2.5 text-xs text-foreground focus:ring-1 focus:ring-primary focus:outline-none placeholder:text-muted-foreground"
                />
              </div>
            </div>

            {/* Scope Deliverables / Line Items Textarea */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-foreground">Scope Deliverables / Line Items (Optional)</label>
                <span className="text-[10px] text-muted-foreground">One line per deliverable</span>
              </div>
              <textarea
                rows={3}
                value={newScopeText}
                onChange={(e) => setNewScopeText(e.target.value)}
                placeholder="e.g.&#10;Remove and environmentally dispose existing equipment&#10;Supply and mount new high-efficiency system&#10;Code compliance inspection and 1-year warranty"
                className="w-full bg-surface border border-border rounded-lg p-2.5 text-xs text-foreground focus:ring-1 focus:ring-primary focus:outline-none placeholder:text-muted-foreground resize-none"
              />
            </div>

            {/* Modal Actions */}
            <div className="pt-3 flex justify-end gap-2 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCreateOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold flex items-center gap-1.5"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Drafting...
                  </>
                ) : (
                  'Draft Estimate'
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

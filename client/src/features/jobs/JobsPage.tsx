import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  MapPin,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  RotateCcw,
  Building2,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  RefreshCw,
  PlusCircle,
  Globe,
  Briefcase,
} from "lucide-react";
import {
  fetchSavedJobs,
  unsaveJob,
  saveJob,
  syncVerifiedJobs,
  fetchJobsWithMeta,
} from "./jobsApi";
import { JobCard, formatJobSourceLabel, getJobFreshness } from "./JobCard";
import type { Job, SyncHealth } from "./types";
import { createApplication } from "../tracker/trackerApi";
import { useLatestResumeId } from "../resume/useResumes";
import { useAuth } from "../auth/useAuth";
import { useToast } from "../../context/ToastContext";
import { apiClient } from "../../lib/api-client";
import {
  getSafeExternalUrl,
  sanitizeJobDescriptionHtml,
} from "../../lib/sanitize";
import { ContentContainer, PageHeader } from "../../components/layout";
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Select,
  Skeleton,
  Tabs,
  Textarea,
} from "../../components/ui";

const JOBS_PER_PAGE = 12;

export const JobsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [activeDrawerJob, setActiveDrawerJob] = useState<Job | null>(null);
  const [drawerTab, setDrawerTab] = useState<"OVERVIEW" | "DESCRIPTION">(
    "OVERVIEW",
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);

  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [isTracking, setIsTracking] = useState(false);

  const [isSyncing, setIsSyncing] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [syncHealth, setSyncHealth] = useState<SyncHealth | null>(null);
  const [importForm, setImportForm] = useState({
    title: "",
    company: "",
    location: "Bengaluru, India",
    source: "LINKEDIN",
    url: "",
    salaryRange: "",
    description: "",
  });
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const resumeId = useLatestResumeId();

  const loadJobs = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [{ jobs: results, syncHealth: health }, savedJobs] =
        await Promise.all([
          fetchJobsWithMeta(),
          fetchSavedJobs().catch(() => []),
        ]);
      setJobs(results);
      if (health) setSyncHealth(health);
      setSavedJobIds(new Set(savedJobs.map((job) => job.id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load jobs.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadJobs();
  }, []);

  const handleSyncVerifiedJobs = async () => {
    if (isSyncing) return;
    try {
      setIsSyncing(true);
      setError(null);
      const syncRes = await syncVerifiedJobs();
      await loadJobs();
      setSyncHealth({
        status: "HEALTHY",
        lastSuccessfulSyncAt: new Date().toISOString(),
        totalFetched: syncRes.totalFetched,
        totalSaved: syncRes.totalSaved,
        totalDeactivated: syncRes.totalDeactivated,
      });
      toast.success(
        "Verified jobs synced",
        `${syncRes.totalSaved} roles added/updated · ${syncRes.totalDeactivated} stale listings deactivated.`,
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to sync verified jobs.";
      setError(msg);
      toast.error("Sync failed", msg);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleImportExternalJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isImporting) return;
    setImportError(null);

    try {
      setIsImporting(true);
      const res = await apiClient.post<{
        success: boolean;
        data: Job;
        job?: Job;
      }>("/jobs/external", importForm);
      const created = res.data ?? res.job!;
      setJobs((prev) => [created, ...prev]);
      setIsImportModalOpen(false);
      setImportForm({
        title: "",
        company: "",
        location: "Bengaluru, India",
        source: "LINKEDIN",
        url: "",
        salaryRange: "",
        description: "",
      });

      toast.success(
        "Job imported",
        `${created.title} at ${created.company} added to your discovery feed.`,
      );

      if (resumeId) {
        navigate(`/matches/${created.id}?resumeId=${resumeId}`);
      } else {
        setActiveDrawerJob(created);
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Could not import job. Check all fields.";
      setImportError(msg);
      toast.error("Import failed", msg);
    } finally {
      setIsImporting(false);
    }
  };

  const crossPlatformLinks = useMemo(() => {
    const roleQuery = search.trim() || user?.targetRole || "Software Engineer";
    const locQuery = locationFilter.trim() || "India";
    const q = encodeURIComponent(roleQuery);
    const l = encodeURIComponent(locQuery);
    const slugRole = roleQuery
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    return [
      {
        name: "LinkedIn Jobs",
        badge: "India & Global",
        url: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${l}`,
      },
      {
        name: "Naukri.com",
        badge: "India",
        url: `https://www.naukri.com/${slugRole}-jobs?k=${q}&l=${l}`,
      },
      {
        name: "Indeed India",
        badge: "Verified Feeds",
        url: `https://in.indeed.com/jobs?q=${q}&l=${l}`,
      },
      {
        name: "Glassdoor",
        badge: "Reviews & Pay",
        url: `https://www.glassdoor.co.in/Job/jobs.htm?sc.keyword=${q}`,
      },
      {
        name: "Wellfound",
        badge: "Startups",
        url: `https://wellfound.com/jobs`,
      },
      {
        name: "Instahyre",
        badge: "Product Tech",
        url: `https://www.instahyre.com/search-jobs/`,
      },
    ];
  }, [search, locationFilter, user?.targetRole]);

  const commonRoleTitles = useMemo(() => {
    const counts = new Map<string, number>();

    const normalizeRoleTitle = (rawTitle: string): string => {
      const cleaned = rawTitle
        .split(/[-–—,|/()]/)[0]
        .replace(
          /\b(Sr\.?|Senior|Jr\.?|Junior|Staff|Principal|Lead|I|II|III|IV)\b/gi,
          "",
        )
        .replace(/\s+/g, " ")
        .trim();
      return cleaned.length > 3 && cleaned.length <= 36
        ? cleaned
        : rawTitle.slice(0, 30);
    };

    jobs.forEach((job) => {
      const role = normalizeRoleTitle(job.title);
      if (role) {
        counts.set(role, (counts.get(role) ?? 0) + 1);
      }
    });

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([title, count]) => ({ title, count }));
  }, [jobs]);

  const sources = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((j) => {
      if (j.source) set.add(j.source.toUpperCase());
    });
    return ["ALL", ...Array.from(set)];
  }, [jobs]);

  const { deduplicatedJobs, duplicateCount } = useMemo(() => {
    const map = new Map<string, Job>();
    let dupes = 0;
    for (const job of jobs) {
      const key = `${job.company.toLowerCase().trim()}::${job.title
        .toLowerCase()
        .replace(/\b(sr\.?|senior|jr\.?|junior|i|ii|iii)\b/g, "")
        .replace(/[^a-z0-9]/g, "")}::${(job.location ?? "remote")
        .toLowerCase()
        .split(",")[0]
        .trim()}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          ...job,
          duplicateSources: [job.source || "ATS"],
        });
      } else {
        dupes++;
        const mergedSources = Array.from(
          new Set([
            ...(existing.duplicateSources ?? []),
            job.source || "ATS",
          ]),
        );
        const newer =
          new Date(job.lastSyncedAt).getTime() >
          new Date(existing.lastSyncedAt).getTime()
            ? job
            : existing;
        map.set(key, { ...newer, duplicateSources: mergedSources });
      }
    }
    return { deduplicatedJobs: [...map.values()], duplicateCount: dupes };
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const normalizedLocation = locationFilter.trim().toLowerCase();

    return deduplicatedJobs.filter((job) => {
      const matchesSearch =
        !normalizedSearch ||
        job.title.toLowerCase().includes(normalizedSearch) ||
        job.company.toLowerCase().includes(normalizedSearch) ||
        job.requirements?.some((r) =>
          r.toLowerCase().includes(normalizedSearch),
        );

      const matchesLocation =
        !normalizedLocation ||
        (normalizedLocation === "india"
          ? /india|bengaluru|bangalore|hyderabad|pune|mumbai|gurgaon|gurugram|noida|chennai|delhi/i.test(
              job.location ?? "",
            )
          : job.location?.toLowerCase().includes(normalizedLocation));

      const matchesSource =
        sourceFilter === "ALL" || job.source?.toUpperCase() === sourceFilter;

      return matchesSearch && matchesLocation && matchesSource;
    });
  }, [deduplicatedJobs, search, locationFilter, sourceFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredJobs.length / JOBS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);

  const paginatedJobs = useMemo(() => {
    const start = (safePage - 1) * JOBS_PER_PAGE;
    return filteredJobs.slice(start, start + JOBS_PER_PAGE);
  }, [filteredJobs, safePage]);

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxButtons = 5;
    let start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [safePage, totalPages]);

  const handleToggleSave = async (job: Job) => {
    if (isSaving) return;
    try {
      setIsSaving(true);
      const isSaved = savedJobIds.has(job.id);
      if (isSaved) {
        await unsaveJob(job.id);
        setSavedJobIds((current) => {
          const next = new Set(current);
          next.delete(job.id);
          return next;
        });
        toast.info("Removed from saved jobs", `${job.title} at ${job.company}`);
      } else {
        await saveJob(job.id);
        setSavedJobIds((current) => {
          const next = new Set(current);
          next.add(job.id);
          return next;
        });
        toast.success("Job saved", `${job.title} at ${job.company}`);
      }
    } catch (err) {
      console.error("Failed to update saved job:", err);
      toast.error("Action failed", "Could not update saved job status.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleTrackApplication = async (job: Job) => {
    if (isTracking) return;
    try {
      setIsTracking(true);
      await createApplication(job.id);
      toast.success(
        "Added to tracker",
        `Now tracking ${job.title} at ${job.company}.`,
      );
      navigate("/applications");
    } catch (err) {
      console.error("Failed to track application:", err);
      toast.error("Tracking failed", "Could not add this role to your tracker.");
    } finally {
      setIsTracking(false);
    }
  };

  const formatLastSynced = (date?: string) => {
    if (!date) return "Recently synced";
    try {
      return new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(date));
    } catch {
      return "Recently synced";
    }
  };

  return (
    <ContentContainer size="xl" className="space-y-5">
      {/* 1. Page Header */}
      <PageHeader
        eyebrow="Verified Job Discovery"
        title="Explore Jobs"
        description="Browse verified engineering roles from official Greenhouse, Lever, and Ashby job boards."
        primaryAction={
          <Button
            variant="primary"
            onClick={() => setIsImportModalOpen(true)}
            leftIcon={<PlusCircle className="h-4 w-4" />}
          >
            Analyze external job
          </Button>
        }
        secondaryActions={
          <>
            <Button
              variant="outline"
              onClick={() => void loadJobs()}
              disabled={isLoading}
              leftIcon={
                <RefreshCw
                  className={`h-3.5 w-3.5 text-primary ${
                    isLoading ? "animate-spin" : ""
                  }`}
                />
              }
            >
              {isLoading ? "Refreshing..." : "Refresh listings"}
            </Button>

            {user?.role === "ADMIN" && (
              <Button
                variant="outline"
                onClick={() => void handleSyncVerifiedJobs()}
                disabled={isSyncing}
                leftIcon={
                  <RefreshCw
                    className={`h-3.5 w-3.5 text-primary ${
                      isSyncing ? "animate-spin" : ""
                    }`}
                  />
                }
              >
                {isSyncing ? "Syncing..." : "Sync ATS boards"}
              </Button>
            )}

            <Button
              variant="outline"
              onClick={() => navigate("/saved-jobs")}
              leftIcon={<BookmarkCheck className="h-3.5 w-3.5 text-primary" />}
            >
              Saved ({savedJobIds.size})
            </Button>
          </>
        }
      />

      {/* Sync Health & Source Integrity Indicator */}
      <Card
        padding="sm"
        className="flex flex-wrap items-center justify-between gap-3 text-xs"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold text-status-success">
            <span className="h-2 w-2 rounded-full bg-status-success" />
            ATS Sync Health: Operational
          </span>
          <span className="text-border-strong" aria-hidden="true">
            |
          </span>
          <span className="text-content-secondary tabular-nums">
            <strong className="font-semibold text-content-heading">
              Last sync:
            </strong>{" "}
            {formatLastSynced(
              syncHealth?.lastSuccessfulSyncAt ?? jobs[0]?.lastSyncedAt,
            )}
          </span>
          <span className="text-border-strong" aria-hidden="true">
            |
          </span>
          <span className="text-content-secondary tabular-nums">
            <strong className="font-semibold text-content-heading">
              {syncHealth?.totalSaved ?? jobs.length}
            </strong>{" "}
            added/updated ·{" "}
            <strong className="font-semibold text-content-heading">
              {syncHealth?.totalDeactivated ?? 0}
            </strong>{" "}
            deactivated ·{" "}
            <strong className="font-semibold text-content-heading">
              {duplicateCount}
            </strong>{" "}
            cross-ATS duplicates merged
          </span>
        </div>
        <span className="text-[11px] font-medium text-content-secondary">
          Sources: Greenhouse · Lever · Ashby · External
        </span>
      </Card>

      {/* External Job Boards Shortcut */}
      <Card padding="sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              <span className="text-xs font-semibold text-content-heading">
                External Job Boards (filtered for "
                {search.trim() || user?.targetRole || "Software Engineer"}" in "
                {locationFilter.trim() || "India"}")
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="text-xs font-medium text-primary hover:text-primary-hover"
            >
              Paste a job description to analyze requirements →
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {crossPlatformLinks.map((platform) => (
              <a
                key={platform.name}
                href={platform.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between rounded-lg border border-border bg-muted/60 px-3 py-2 transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary-soft/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-content-heading group-hover:text-primary">
                    {platform.name}
                  </p>
                  <p className="text-[11px] text-content-secondary">
                    {platform.badge}
                  </p>
                </div>
                <ExternalLink className="h-3 w-3 shrink-0 text-content-secondary group-hover:text-primary" />
              </a>
            ))}
          </div>
      </Card>

      {/* 2. Search & Filter Bar */}
      <Card
        padding="sm"
        className="grid gap-3 md:grid-cols-[1.5fr_1fr_auto_auto]"
      >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-secondary" />
            <input
              type="text"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by job title, company, or skill (e.g. React, Node.js, Stripe)..."
              className="w-full rounded-lg border border-border bg-surface pl-10 pr-4 py-2 text-xs text-content-heading outline-none placeholder:text-content-secondary focus:border-primary"
            />
          </div>

          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-secondary" />
            <input
              type="text"
              value={locationFilter}
              onChange={(event) => {
                setLocationFilter(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Location (e.g. Bengaluru, Remote, India)..."
              className="w-full rounded-lg border border-border bg-surface pl-10 pr-4 py-2 text-xs text-content-heading outline-none placeholder:text-content-secondary focus:border-primary"
            />
          </div>

          {sources.length > 1 && (
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by source"
              className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-content-heading outline-none focus:border-primary"
            >
              {sources.map((src) => (
                <option key={src} value={src}>
                  {src === "ALL" ? "All sources" : src}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setLocationFilter("");
              setSourceFilter("ALL");
              setCurrentPage(1);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-content-body transition-colors hover:border-border-strong hover:bg-muted hover:text-content-heading"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
      </Card>

      {/* Quick Region & Role Filters */}
      {commonRoleTitles.length > 0 && (
        <Card padding="sm" className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-content-secondary">
                Quick filters by role and location
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: "All locations", val: "" },
                  { label: "India", val: "India" },
                  { label: "Bengaluru", val: "Bengaluru" },
                  { label: "Pune / Hyderabad", val: "Pune" },
                  { label: "Remote", val: "Remote" },
                ].map((loc) => {
                  const active =
                    locationFilter.toLowerCase() === loc.val.toLowerCase();
                  return (
                    <button
                      key={loc.label}
                      type="button"
                      onClick={() => {
                        setLocationFilter(loc.val);
                        setCurrentPage(1);
                      }}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-primary/40 bg-primary-soft text-primary"
                          : "border-border bg-muted text-content-secondary hover:border-border-strong hover:text-content-heading"
                      }`}
                    >
                      {loc.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {commonRoleTitles.map(({ title, count }) => {
                const isSelected =
                  search.trim().toLowerCase() === title.toLowerCase();
                return (
                  <button
                    key={title}
                    type="button"
                    onClick={() => {
                      setSearch(isSelected ? "" : title);
                      setCurrentPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? "border-primary/50 bg-primary-soft text-primary"
                        : "border-border bg-surface text-content-body hover:border-border-strong hover:bg-muted"
                    }`}
                  >
                    <span className="max-w-[200px] truncate">{title}</span>
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-content-secondary tabular-nums">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
        </Card>
      )}

      {/* Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-content-secondary">
        <p className="tabular-nums">
          Showing {filteredJobs.length}{" "}
          {filteredJobs.length === 1 ? "role" : "roles"} · Page {safePage} of{" "}
          {totalPages}
        </p>
        {!resumeId && (
          <Link
            to="/resume"
            className="font-medium text-primary hover:underline"
          >
            Upload your resume to see requirement coverage for each role →
          </Link>
        )}
      </div>

      {error && (
        <ErrorState
          title="Unable to load jobs"
          message={error}
          onRetry={() => void loadJobs()}
        />
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Skeleton key={n} className="h-44 w-full" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <EmptyState
          title="No jobs synchronized yet"
          description="Refresh listings to synchronize verified engineering roles from public company job boards."
          icon={<Briefcase className="h-5 w-5" />}
          action={
            <Button variant="primary" onClick={() => void loadJobs()}>
              Refresh listings
            </Button>
          }
        />
      ) : filteredJobs.length === 0 ? (
        <EmptyState
          title="No jobs match your filters"
          description="Try widening your search query, location, or source filter."
          icon={<Search className="h-5 w-5" />}
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setSearch("");
                setLocationFilter("");
                setSourceFilter("ALL");
                setCurrentPage(1);
              }}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {paginatedJobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  resumeId={resumeId}
                  isSelected={activeDrawerJob?.id === job.id}
                  onSelect={(selected) => {
                    setActiveDrawerJob(selected);
                    setDrawerTab("OVERVIEW");
                  }}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Job pages"
                className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5"
              >
                <span className="text-xs text-content-secondary tabular-nums">
                  Showing {(safePage - 1) * JOBS_PER_PAGE + 1}–
                  {Math.min(safePage * JOBS_PER_PAGE, filteredJobs.length)} of{" "}
                  {filteredJobs.length}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-content-body transition-colors hover:border-border-strong hover:bg-muted disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>

                  {pageNumbers.map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => {
                        setCurrentPage(pageNum);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className={`h-8 min-w-[32px] rounded-lg border px-2.5 font-mono text-xs font-semibold tabular-nums transition-colors ${
                        pageNum === safePage
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-surface text-content-body hover:border-border-strong hover:bg-muted"
                      }`}
                    >
                      {pageNum}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-content-body transition-colors hover:border-border-strong hover:bg-muted disabled:opacity-40"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      {/* Modal: Import External Job */}
      <Modal
        open={isImportModalOpen}
        onClose={() => !isImporting && setIsImportModalOpen(false)}
        title="Import a Job Description"
        description="Paste any external job listing to extract required skills, calculate requirement coverage, and practice a targeted interview."
        size="lg"
      >
        {importError && (
          <div className="mb-4 rounded-input border border-status-danger-border bg-status-danger-soft p-3 text-xs text-status-danger">
            {importError}
          </div>
        )}

        <form onSubmit={handleImportExternalJob} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Role title *"
              required
              value={importForm.title}
              onChange={(e) =>
                setImportForm((f) => ({ ...f, title: e.target.value }))
              }
              placeholder="e.g., Full-Stack Engineer"
            />
            <Input
              label="Company name *"
              required
              value={importForm.company}
              onChange={(e) =>
                setImportForm((f) => ({ ...f, company: e.target.value }))
              }
              placeholder="e.g., Stripe, Razorpay"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Source"
              value={importForm.source}
              onChange={(e) =>
                setImportForm((f) => ({ ...f, source: e.target.value }))
              }
              options={[
                { value: "LINKEDIN", label: "LinkedIn" },
                { value: "NAUKRI", label: "Naukri.com" },
                { value: "INDEED", label: "Indeed" },
                { value: "GLASSDOOR", label: "Glassdoor" },
                { value: "WELLFOUND", label: "Wellfound" },
                { value: "GREENHOUSE", label: "Greenhouse" },
              ]}
            />
            <Input
              label="Location"
              value={importForm.location}
              onChange={(e) =>
                setImportForm((f) => ({ ...f, location: e.target.value }))
              }
              placeholder="Bengaluru, India"
            />
            <Input
              label="Job URL (optional)"
              type="url"
              value={importForm.url}
              onChange={(e) =>
                setImportForm((f) => ({ ...f, url: e.target.value }))
              }
              placeholder="https://..."
            />
          </div>

          <Textarea
            label="Job description & requirements *"
            rows={5}
            required
            value={importForm.description}
            onChange={(e) =>
              setImportForm((f) => ({
                ...f,
                description: e.target.value,
              }))
            }
            placeholder="Paste the full job description here..."
          />

          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={isImporting}
              onClick={() => setIsImportModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={isImporting}>
              {isImporting ? "Analyzing..." : "Save & run match →"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 4. Job Detail Drawer */}
      <Drawer
        open={Boolean(activeDrawerJob)}
        onClose={() => setActiveDrawerJob(null)}
        title={activeDrawerJob?.title ?? "Job Details"}
        description={
          activeDrawerJob
            ? `${activeDrawerJob.company}${
                activeDrawerJob.location ? ` · ${activeDrawerJob.location}` : ""
              } · ${formatJobSourceLabel(activeDrawerJob.source)}`
            : undefined
        }
        widthClassName="max-w-2xl"
        footer={
          activeDrawerJob ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleToggleSave(activeDrawerJob)}
                  disabled={isSaving}
                  leftIcon={
                    savedJobIds.has(activeDrawerJob.id) ? (
                      <BookmarkCheck className="h-3.5 w-3.5 text-primary" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {savedJobIds.has(activeDrawerJob.id) ? "Saved" : "Save job"}
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  loading={isTracking}
                  onClick={() => void handleTrackApplication(activeDrawerJob)}
                >
                  Add to tracker
                </Button>

                {getSafeExternalUrl(activeDrawerJob.url) && (
                  <a
                    href={getSafeExternalUrl(activeDrawerJob.url)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1 rounded-input border border-border bg-surface px-3 text-xs font-medium text-primary transition-colors hover:bg-primary-soft"
                  >
                    <span>Apply on company site</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    navigate(
                      `/skill-gaps/${activeDrawerJob.id}${
                        resumeId ? `?resumeId=${resumeId}` : ""
                      }`,
                    )
                  }
                >
                  Start interview
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    navigate(
                      `/matches/${activeDrawerJob.id}${
                        resumeId ? `?resumeId=${resumeId}` : ""
                      }`,
                    )
                  }
                  rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
                >
                  Run match
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {activeDrawerJob && (
          <div className="space-y-5">
            <Card muted padding="sm" className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="primary" size="sm">
                  {formatJobSourceLabel(activeDrawerJob.source)}
                </Badge>
                <Badge
                  tone={getJobFreshness(activeDrawerJob).tone}
                  size="sm"
                >
                  {getJobFreshness(activeDrawerJob).label}
                </Badge>
                {activeDrawerJob.salaryRange && (
                  <Badge tone="neutral" size="sm">
                    {activeDrawerJob.salaryRange}
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-content-secondary tabular-nums">
                <span className="inline-flex items-center gap-1 font-medium text-content-heading">
                  <Building2 className="h-3 w-3 text-primary" />
                  {activeDrawerJob.company}
                </span>
                <span>·</span>
                <span>
                  Posted: {formatLastSynced(activeDrawerJob.createdAt)}
                </span>
                <span>·</span>
                <span>
                  Synced: {formatLastSynced(activeDrawerJob.lastSyncedAt)}
                </span>
              </div>
            </Card>

            <Tabs
              activeTab={drawerTab}
              onChange={(tab) => setDrawerTab(tab as "OVERVIEW" | "DESCRIPTION")}
              items={[
                {
                  id: "OVERVIEW",
                  label: "Requirements",
                  count: activeDrawerJob.requirements.length,
                  content: (
                    <div className="space-y-4">
                      {activeDrawerJob.requirements.length === 0 ? (
                        <p className="text-xs text-content-secondary">
                          No structured skill tags were listed on this posting.
                          Switch to the Full description tab to read the complete
                          role details.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {activeDrawerJob.requirements.map((req) => (
                            <Badge key={req} tone="neutral" size="sm">
                              {req}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  id: "DESCRIPTION",
                  label: "Full description",
                  content: (
                    <Card padding="md">
                      <div
                        className="max-w-none space-y-3 text-sm leading-7 text-content-body"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeJobDescriptionHtml(
                            activeDrawerJob.description,
                          ),
                        }}
                      />
                    </Card>
                  ),
                },
              ]}
            />
          </div>
        )}
      </Drawer>
    </ContentContainer>
  );
};

export default JobsPage;

import { useNavigate } from "react-router-dom";
import { ArrowRight, ShieldCheck, Target } from "lucide-react";
import { NextAction } from "./readinessApi";
import { useReadiness } from "./useReadiness";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
} from "../../components/ui";

const getActionConfig = (
  action: NextAction,
): { to: string; label: string; contextLabel: string } => {
  switch (action.type) {
    case "UPLOAD_RESUME":
      return {
        to: "/resume",
        label: "Upload a resume",
        contextLabel: "Step 1 · Baseline Skill Extraction",
      };
    case "PRACTICE_SKILL":
      return {
        to: "/jobs",
        label: `Practice ${action.skill}`,
        contextLabel: `Targeted Skill Gap · ${action.skill}`,
      };
    case "EXPLORE_JOBS":
      return {
        to: "/jobs",
        label: "Browse verified jobs",
        contextLabel: "Role Discovery · Verified ATS Postings",
      };
    case "START_INTERVIEW":
      return {
        to: "/jobs",
        label: "Start targeted interview",
        contextLabel: "Interview Verification · Rubric Assessment",
      };
  }
};

export function ReadinessPanel() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useReadiness();

  if (isLoading) {
    return (
      <Card padding="md" className="space-y-3" aria-busy="true">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-8 w-36" />
        </div>
        <Skeleton className="h-6 w-2/3" />
      </Card>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title="Could not load your next best action"
        message="We could not retrieve your latest readiness recommendation."
        onRetry={() => void refetch()}
      />
    );
  }

  if (!data) {
    return (
      <EmptyState
        title="No readiness recommendation yet"
        description="Upload your resume to get your first personalized next step."
        action={
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate("/resume")}
          >
            Upload resume
          </Button>
        }
      />
    );
  }

  const defense = data.defenseSummary;
  const cta = getActionConfig(data.nextAction);

  return (
    <section
      aria-labelledby="next-best-action-heading"
      className="flex flex-col justify-between gap-4 rounded-card border border-primary/25 bg-primary-soft/50 p-4 shadow-xs sm:flex-row sm:items-center sm:p-5"
    >
      <div className="space-y-1.5 max-w-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            tone="primary"
            size="sm"
            icon={<Target className="h-3 w-3" />}
          >
            Next Best Action
          </Badge>
          <span className="text-xs font-medium text-content-secondary">
            {cta.contextLabel}
          </span>
          {defense && (
            <Badge
              tone={
                defense.defensibilityPct >= 70
                  ? "success"
                  : defense.defensibilityPct >= 40
                    ? "primary"
                    : "warning"
              }
              size="sm"
              icon={<ShieldCheck className="h-3 w-3" />}
            >
              {defense.defensibilityPct}% resume verified
            </Badge>
          )}
        </div>
        <h2
          id="next-best-action-heading"
          className="text-base font-semibold text-content-heading sm:text-lg"
        >
          {data.nextAction.reason}
        </h2>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Button
          variant="primary"
          size="md"
          onClick={() => navigate(cta.to)}
          rightIcon={<ArrowRight className="h-4 w-4" />}
        >
          {cta.label}
        </Button>
      </div>
    </section>
  );
}

export default ReadinessPanel;

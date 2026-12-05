"use client";

import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Copy,
  Download,
  FileText,
  Filter,
  History,
  LayoutDashboard,
  Link,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AuditRecord,
  DashboardData,
  ResponseRecord,
  SegmentRecord,
  SurveyRecord,
  SurveyQuestion,
  WorkspaceSettings,
} from "@/lib/types";

type View =
  | "overview"
  | "surveys"
  | "builder"
  | "responses"
  | "analytics"
  | "feedback"
  | "audiences"
  | "activity"
  | "settings";

type FilterState = {
  surveyId: string;
  segmentId: string;
  channel: string;
  sentiment: string;
  fromDate: string;
  toDate: string;
  minScore: string;
  maxScore: string;
  query: string;
};

const emptyDashboard: DashboardData = {
  totalResponses: 0,
  activeSurveys: 0,
  averageSatisfaction: 0,
  nps: 0,
  responseChange: 0,
  trend: [],
  surveyBreakdown: [],
  recentResponses: [],
  themes: [],
  sentiment: { positive: 0, neutral: 0, negative: 0 },
};

const emptySettings: WorkspaceSettings = {
  workspaceName: "Experience workspace",
  organization: "Northstar Labs (demo)",
  defaultLanguage: "English",
  retentionDays: 180,
  anonymizedResponses: true,
  distributionMode: "local-simulation",
};

const navItems: {
  id: View;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "surveys", label: "Projects", icon: ClipboardList },
  { id: "responses", label: "Responses", icon: MessageCircle },
  { id: "analytics", label: "Dashboards", icon: BarChart3 },
  { id: "feedback", label: "Text insights", icon: Sparkles },
  { id: "audiences", label: "Audiences", icon: Users },
  { id: "activity", label: "Activity", icon: History },
];

const questionTypes: {
  kind: SurveyQuestion["kind"];
  title: string;
  description: string;
  icon: typeof Star;
}[] = [
  { kind: "choice", title: "Choice", description: "Select one answer", icon: ClipboardList },
  { kind: "rating", title: "Rating", description: "Rate from 1 to 5", icon: Star },
  { kind: "text", title: "Text entry", description: "Open-ended feedback", icon: FileText },
  { kind: "nps", title: "Net promoter", description: "0–10 recommendation", icon: Zap },
];

function makeQuestion(kind: SurveyQuestion["kind"]): SurveyQuestion {
  const id = `question-${crypto.randomUUID()}`;
  const presets: Record<SurveyQuestion["kind"], string> = {
    choice: "What matters most to you?",
    rating: "How would you rate your experience?",
    text: "What could we do better?",
    nps: "How likely are you to recommend us?",
  };
  return {
    id,
    kind,
    prompt: presets[kind],
    required: kind !== "text",
    choices: kind === "choice" ? ["Option one", "Option two", "Option three"] : [],
    scale: kind === "nps" ? 10 : 5,
  };
}

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "Something went wrong.");
  return payload;
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function shortDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function AppButton({
  children,
  onClick,
  variant = "secondary",
  disabled = false,
  className = "",
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  disabled?: boolean;
  className?: string;
  type?: "button" | "submit";
}) {
  return (
    <button
      className={`app-button app-button-${variant} ${className}`}
      type={type}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function PageHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="heading-actions">{actions}</div>}
    </div>
  );
}

function StatusBadge({ status }: { status: SurveyRecord["status"] }) {
  return <span className={`status-badge status-${status}`}>{status}</span>;
}

function SentimentBadge({ sentiment }: { sentiment: ResponseRecord["sentiment"] }) {
  return (
    <span className={`sentiment-badge sentiment-${sentiment}`}>
      <span className="sentiment-dot" />
      {sentiment}
    </span>
  );
}

function MetricCard({
  label,
  value,
  note,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  icon: typeof Activity;
  tone: string;
}) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone}`}>
        <Icon size={17} strokeWidth={1.8} />
      </div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-note">
        <span className="positive-note"><ArrowUpRight size={13} /> {note}</span>
        <span>vs. last month</span>
      </div>
    </article>
  );
}

function TrendChart({ dashboard }: { dashboard: DashboardData }) {
  const values = dashboard.trend.map((item) => item.responses);
  const maximum = Math.max(...values, 1);
  const points = dashboard.trend.map((item, index) => {
    const x = dashboard.trend.length > 1 ? (index / (dashboard.trend.length - 1)) * 100 : 50;
    const y = 84 - (item.responses / maximum) * 62;
    return `${x},${y}`;
  });
  const line = points.join(" ");
  const area = points.length
    ? `0,100 ${line} 100,100`
    : "0,96 20,86 40,91 60,54 80,62 100,28 100,100";

  return (
    <div className="trend-chart">
      <div className="chart-axis-labels"><span>40</span><span>30</span><span>20</span><span>10</span><span>0</span></div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Weekly response trend">
        <defs>
          <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#6559cf" stopOpacity=".2" />
            <stop offset="100%" stopColor="#6559cf" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[20, 40, 60, 80].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} className="chart-gridline" />)}
        <polygon points={area} fill="url(#trendFill)" />
        <polyline points={line || "0,82 20,72 40,78 60,48 80,56 100,28"} className="chart-line" />
        {points.map((point, index) => {
          const [cx, cy] = point.split(",");
          return <circle key={index} cx={cx} cy={cy} r="1.5" className="chart-point" />;
        })}
      </svg>
      <div className="chart-labels">
        {(dashboard.trend.length ? dashboard.trend : Array.from({ length: 6 }, (_, index) => ({ label: `Week ${index + 1}` }))).map((item, index) => (
          <span key={`${item.label}-${index}`}>{item.label}</span>
        ))}
      </div>
    </div>
  );
}

function SurveyTable({
  surveys,
  onOpen,
  onToggle,
  responseCounts,
}: {
  surveys: SurveyRecord[];
  onOpen: (survey: SurveyRecord) => void;
  onToggle: (survey: SurveyRecord) => void;
  responseCounts: Record<string, number>;
}) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr><th>Project</th><th>Status</th><th>Questions</th><th>Responses</th><th>Updated</th><th /></tr>
        </thead>
        <tbody>
          {surveys.map((survey) => (
            <tr key={survey.id}>
              <td>
                <button className="survey-name-cell" onClick={() => onOpen(survey)}>
                  <span className={`survey-mark mark-${survey.folder.toLowerCase().replaceAll(" ", "-")}`}>
                    {survey.title.slice(0, 1)}
                  </span>
                  <span><strong>{survey.title}</strong><small>{survey.folder}</small></span>
                </button>
              </td>
              <td><button className="status-action" onClick={() => onToggle(survey)} aria-label={`Change ${survey.title} status`}><StatusBadge status={survey.status} /></button></td>
              <td>{survey.questions.length}</td>
              <td>{responseCounts[survey.id] ?? 0}</td>
              <td>{dateLabel(survey.updatedAt)}</td>
              <td><button className="icon-button row-more" onClick={() => onOpen(survey)} aria-label={`Edit ${survey.title}`}><MoreHorizontal size={17} /></button></td>
            </tr>
          ))}
          {!surveys.length && <tr><td className="empty-table" colSpan={6}>No projects yet. Create a survey to get started.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function ResponseList({
  responses,
  segments,
  surveys,
}: {
  responses: ResponseRecord[];
  segments: SegmentRecord[];
  surveys: SurveyRecord[];
}) {
  const segmentName = (id: string) => segments.find((segment) => segment.id === id)?.name ?? "All customers";
  const surveyName = (id: string) => surveys.find((survey) => survey.id === id)?.title ?? "Experience pulse";

  if (!responses.length) {
    return <div className="empty-state"><div className="empty-state-icon"><MessageCircle size={22} /></div><h3>No responses match these filters</h3><p>Try a different audience, sentiment, or search term.</p></div>;
  }

  return (
    <div className="response-list">
      {responses.map((response) => (
        <article className="response-row" key={response.id}>
          <div className="response-score">{response.npsScore ?? response.satisfaction ?? "—"}</div>
          <div className="response-main">
            <div className="response-title">
              <strong>{response.theme}</strong>
              <SentimentBadge sentiment={response.sentiment} />
            </div>
            <p>{response.feedback}</p>
            <div className="response-meta">
              <span>{surveyName(response.surveyId)}</span><i />
              <span>{segmentName(response.segmentId)}</span><i />
              <span>{response.channel}</span><i />
              <span>{dateLabel(response.createdAt)}</span>
            </div>
          </div>
          <button className="icon-button response-more" aria-label="More response options"><MoreHorizontal size={18} /></button>
        </article>
      ))}
    </div>
  );
}

function ResponseExplorer({
  responses,
  surveys,
  segments,
  filter,
  onFilter,
  exportUrl,
}: {
  responses: ResponseRecord[];
  surveys: SurveyRecord[];
  segments: SegmentRecord[];
  filter: FilterState;
  onFilter: (filter: FilterState) => void;
  exportUrl: string;
}) {
  const update = (patch: Partial<FilterState>) => onFilter({ ...filter, ...patch });
  const reset = () => onFilter({
    surveyId: "all",
    segmentId: "all",
    channel: "all",
    sentiment: "all",
    fromDate: "",
    toDate: "",
    minScore: "",
    maxScore: "",
    query: "",
  });

  return (
    <div className="page-content">
      <PageHeading
        eyebrow="VOICE OF CUSTOMER"
        title="Response explorer"
        description="Explore synthetic feedback across every listening post."
        actions={<a className="app-button app-button-secondary export-link" href={exportUrl}><Download size={15} /> Export CSV</a>}
      />
      <div className="filter-toolbar response-filter-toolbar">
        <label className="search-field"><Search size={16} /><input value={filter.query} onChange={(event) => update({ query: event.target.value })} placeholder="Search feedback or themes" /></label>
        <label className="select-field"><ClipboardList size={15} /><select aria-label="Filter responses by survey" value={filter.surveyId} onChange={(event) => update({ surveyId: event.target.value })}><option value="all">All projects</option>{surveys.map((survey) => <option value={survey.id} key={survey.id}>{survey.title}</option>)}</select><ChevronDown size={14} /></label>
        <label className="select-field"><Users size={15} /><select aria-label="Filter responses by segment" value={filter.segmentId} onChange={(event) => update({ segmentId: event.target.value })}><option value="all">All audiences</option>{segments.map((segment) => <option value={segment.id} key={segment.id}>{segment.name}</option>)}</select><ChevronDown size={14} /></label>
        <label className="select-field"><Activity size={15} /><select aria-label="Filter responses by sentiment" value={filter.sentiment} onChange={(event) => update({ sentiment: event.target.value })}><option value="all">All sentiment</option><option value="positive">Positive</option><option value="neutral">Neutral</option><option value="negative">Negative</option></select><ChevronDown size={14} /></label>
      </div>
      <div className="filter-toolbar filter-toolbar-secondary">
        <label className="select-field"><Send size={14} /><select aria-label="Filter responses by channel" value={filter.channel} onChange={(event) => update({ channel: event.target.value })}><option value="all">All channels</option><option>In-product</option><option>Email</option><option>Web</option></select><ChevronDown size={14} /></label>
        <label className="date-filter-field"><span>From</span><input aria-label="Filter from date" type="date" value={filter.fromDate} onChange={(event) => update({ fromDate: event.target.value })} /></label>
        <label className="date-filter-field"><span>To</span><input aria-label="Filter to date" type="date" value={filter.toDate} onChange={(event) => update({ toDate: event.target.value })} /></label>
        <label className="score-filter-field"><span>Score ≥</span><input aria-label="Minimum score" type="number" min="0" max="10" placeholder="0" value={filter.minScore} onChange={(event) => update({ minScore: event.target.value })} /></label>
        <label className="score-filter-field"><span>Score ≤</span><input aria-label="Maximum score" type="number" min="0" max="10" placeholder="10" value={filter.maxScore} onChange={(event) => update({ maxScore: event.target.value })} /></label>
        <button className="text-button clear-filters" onClick={reset}>Clear filters</button>
      </div>
      <section className="panel responses-panel">
        <div className="response-summary"><span><strong>{responses.length}</strong> responses</span><span>Anonymous · synthetic data · scores normalized to 0–10</span></div>
        <ResponseList responses={responses} segments={segments} surveys={surveys} />
      </section>
      <div className="privacy-note"><ShieldCheck size={15} /> No names, emails, or respondent contact details are stored.</div>
    </div>
  );
}

function QuestionPreview({
  question,
  index,
  answer,
  onAnswer,
}: {
  question: SurveyQuestion;
  index: number;
  answer: string;
  onAnswer: (value: string) => void;
}) {
  return (
    <div className="preview-question">
      <div className="preview-question-label">
        <span>{String(index + 1).padStart(2, "0")}</span>
        <strong>{question.prompt}</strong>
        {question.required && <em>Required</em>}
      </div>
      {question.kind === "choice" && (
        <div className="preview-options">
          {question.choices.map((choice) => (
            <button key={choice} className={answer === choice ? "preview-option selected" : "preview-option"} onClick={() => onAnswer(choice)}>
              <span className="radio-dot" />{choice}
            </button>
          ))}
        </div>
      )}
      {question.kind === "rating" && (
        <div className="preview-scale">
          {Array.from({ length: question.scale }, (_, value) => (
            <button key={value} className={answer === String(value + 1) ? "scale-cell selected" : "scale-cell"} onClick={() => onAnswer(String(value + 1))}>{value + 1}</button>
          ))}
          <span>Not at all</span><span>Very much</span>
        </div>
      )}
      {question.kind === "nps" && (
        <div className="preview-scale nps-preview">
          {Array.from({ length: 11 }, (_, value) => (
            <button key={value} className={answer === String(value) ? "scale-cell selected" : "scale-cell"} onClick={() => onAnswer(String(value))}>{value}</button>
          ))}
          <span>Not likely</span><span>Extremely likely</span>
        </div>
      )}
      {question.kind === "text" && (
        <textarea value={answer} onChange={(event) => onAnswer(event.target.value)} placeholder="Share your thoughts…" rows={3} />
      )}
    </div>
  );
}

function Modal({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`modal-card ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-heading">
          <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

function Overview({
  dashboard,
  surveys,
  responses,
  segments,
  onOpenSurvey,
  onView,
  onCreate,
}: {
  dashboard: DashboardData;
  surveys: SurveyRecord[];
  responses: ResponseRecord[];
  segments: SegmentRecord[];
  onOpenSurvey: (survey: SurveyRecord) => void;
  onView: (view: View) => void;
  onCreate: () => void;
}) {
  return (
    <div className="page-content">
      <PageHeading
        eyebrow="EXPERIENCE MANAGEMENT"
        title="Good afternoon, Maya"
        description="Here’s what customers are telling you this week."
        actions={<><AppButton onClick={() => onView("analytics")}><BarChart3 size={15} /> View analytics</AppButton><AppButton variant="primary" onClick={onCreate}><Plus size={16} /> New project</AppButton></>}
      />
      <div className="metric-grid">
        <MetricCard label="Total responses" value={dashboard.totalResponses.toLocaleString()} note={`+${dashboard.responseChange}%`} icon={MessageCircle} tone="violet" />
        <MetricCard label="Avg. satisfaction" value={dashboard.averageSatisfaction ? `${dashboard.averageSatisfaction.toFixed(1)} / 5` : "—"} note="+0.3" icon={Star} tone="amber" />
        <MetricCard label="Net promoter score" value={`${dashboard.nps}`} note="+8 pts" icon={Zap} tone="green" />
        <MetricCard label="Active projects" value={String(dashboard.activeSurveys)} note="On track" icon={Activity} tone="blue" />
      </div>
      <div className="overview-grid">
        <section className="panel trend-panel">
          <div className="panel-heading">
            <div><h2>Experience over time</h2><p>Response volume and satisfaction trend</p></div>
            <button className="select-like">Last 6 weeks <ChevronDown size={14} /></button>
          </div>
          <div className="chart-legend"><span><i className="legend-dot violet-dot" /> Responses</span><span><i className="legend-dot mint-dot" /> Satisfaction</span></div>
          <TrendChart dashboard={dashboard} />
          <div className="chart-footnote"><span><span className="live-dot" /> Updated just now</span><button className="text-button" onClick={() => onView("analytics")}>Explore analytics <ArrowRight size={14} /></button></div>
        </section>
        <section className="panel pulse-panel">
          <div className="panel-heading"><div><h2>Customer pulse</h2><p>How people feel about your experience</p></div><button className="icon-button"><MoreHorizontal size={18} /></button></div>
          <div className="pulse-score">{dashboard.nps}<span>NPS</span></div>
          <div className="pulse-caption">Strong advocacy from your customers</div>
          <div className="sentiment-bars">
            {(["positive", "neutral", "negative"] as const).map((sentiment) => {
              const count = dashboard.sentiment[sentiment];
              const total = Math.max(dashboard.totalResponses, 1);
              return <div className="sentiment-bar-row" key={sentiment}><div><span className={`mini-sentiment ${sentiment}`} />{sentiment}<strong>{Math.round((count / total) * 100)}%</strong></div><div className="progress-track"><span className={`progress-${sentiment}`} style={{ width: `${Math.max((count / total) * 100, 4)}%` }} /></div></div>;
            })}
          </div>
          <button className="panel-footer-link" onClick={() => onView("feedback")}>See what’s driving sentiment <ArrowRight size={14} /></button>
        </section>
      </div>
      <div className="overview-grid bottom-grid">
        <section className="panel projects-panel">
          <div className="panel-heading"><div><h2>Projects</h2><p>Your latest experience programs</p></div><button className="text-button" onClick={() => onView("surveys")}>View all <ArrowRight size={14} /></button></div>
          <div className="mini-projects">
            {surveys.slice(0, 4).map((survey) => (
              <button className="mini-project" key={survey.id} onClick={() => onOpenSurvey(survey)}>
                <span className={`survey-mark mark-${survey.folder.toLowerCase().replaceAll(" ", "-")}`}>{survey.title.slice(0, 1)}</span>
                <span className="mini-project-copy"><strong>{survey.title}</strong><small>{survey.folder} · {survey.questions.length} questions</small></span>
                <StatusBadge status={survey.status} /><ChevronRight size={15} className="muted-icon" />
              </button>
            ))}
            {!surveys.length && <div className="empty-inline">Create a survey project to see it here.</div>}
          </div>
        </section>
        <section className="panel recent-panel">
          <div className="panel-heading"><div><h2>Recent feedback</h2><p>Latest voices from your audience</p></div><button className="text-button" onClick={() => onView("responses")}>View all <ArrowRight size={14} /></button></div>
          <div className="recent-feedback-list">
            {responses.slice(0, 3).map((response) => {
              const segment = segments.find((entry) => entry.id === response.segmentId);
              return <article className="recent-feedback" key={response.id}><div className="feedback-mark"><MessageCircle size={15} /></div><div><div className="recent-feedback-title"><strong>{response.theme}</strong><SentimentBadge sentiment={response.sentiment} /></div><p>“{response.feedback}”</p><small>{segment?.name ?? "Audience"} · {shortDate(response.createdAt)}</small></div></article>;
            })}
            {!responses.length && <div className="empty-inline">Seeded feedback will appear here.</div>}
          </div>
        </section>
      </div>
      <div className="privacy-note"><ShieldCheck size={15} /> Local demo workspace · synthetic, anonymous response data only</div>
    </div>
  );
}

function SurveyLibrary({
  surveys,
  responseCounts,
  onOpen,
  onToggle,
  onCreate,
}: {
  surveys: SurveyRecord[];
  responseCounts: Record<string, number>;
  onOpen: (survey: SurveyRecord) => void;
  onToggle: (survey: SurveyRecord) => void;
  onCreate: () => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const filtered = surveys.filter((survey) =>
    `${survey.title} ${survey.folder}`.toLowerCase().includes(query.toLowerCase()) &&
    (status === "all" || survey.status === status),
  );
  return (
    <div className="page-content">
      <PageHeading eyebrow="PROJECTS" title="Experience projects" description="Create, organize, and manage every customer listening program." actions={<AppButton variant="primary" onClick={onCreate}><Plus size={16} /> New project</AppButton>} />
      <div className="filter-toolbar">
        <label className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects" /></label>
        <label className="select-field"><Filter size={15} /><select aria-label="Filter projects by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="draft">Draft</option><option value="closed">Closed</option></select><ChevronDown size={14} /></label>
        <div className="toolbar-spacer" /><button className="icon-button bordered-icon"><MoreHorizontal size={18} /></button>
      </div>
      <section className="panel library-panel">
        <div className="library-summary"><span><strong>{filtered.length}</strong> projects</span><span>{surveys.filter((survey) => survey.status === "active").length} active · {surveys.filter((survey) => survey.status === "draft").length} drafts</span></div>
        <SurveyTable surveys={filtered} responseCounts={responseCounts} onOpen={onOpen} onToggle={onToggle} />
      </section>
      <div className="privacy-note"><ShieldCheck size={15} /> Survey distribution is simulated locally. No real invitations are sent.</div>
    </div>
  );
}

function SurveyBuilder({
  survey,
  surveys,
  saving,
  onSave,
  onBack,
  onPreview,
  onDistribute,
  onChange,
  onAddQuestion,
  onOpenSurvey,
}: {
  survey: SurveyRecord;
  surveys: SurveyRecord[];
  saving: boolean;
  onSave: () => void;
  onBack: () => void;
  onPreview: () => void;
  onDistribute: () => void;
  onChange: (survey: SurveyRecord) => void;
  onAddQuestion: (kind: SurveyQuestion["kind"]) => void;
  onOpenSurvey: (survey: SurveyRecord) => void;
}) {
  const updateQuestion = (id: string, patch: Partial<SurveyQuestion>) => {
    onChange({ ...survey, questions: survey.questions.map((question) => question.id === id ? { ...question, ...patch } : question) });
  };
  const removeQuestion = (id: string) => onChange({ ...survey, questions: survey.questions.filter((question) => question.id !== id) });
  const moveQuestion = (id: string, direction: -1 | 1) => {
    const index = survey.questions.findIndex((question) => question.id === id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= survey.questions.length) return;
    const questions = [...survey.questions];
    [questions[index], questions[nextIndex]] = [questions[nextIndex], questions[index]];
    onChange({ ...survey, questions });
  };
  const savedSurvey = surveys.find((item) => item.id === survey.id);
  const hasUnsavedChanges = !savedSurvey ||
    survey.title !== savedSurvey.title ||
    survey.description !== savedSurvey.description ||
    survey.status !== savedSurvey.status ||
    survey.folder !== savedSurvey.folder ||
    JSON.stringify(survey.questions) !== JSON.stringify(savedSurvey.questions);

  return (
    <div className="builder-page">
      <div className="builder-topbar">
        <button className="back-button" onClick={onBack}><ArrowLeft size={16} /> Projects</button>
        <div className="builder-breadcrumb"><ChevronRight size={13} /> {survey.folder} <ChevronRight size={13} /> <strong>{survey.title}</strong></div>
        <div className="builder-actions"><span className="save-state"><span className="live-dot" /> {hasUnsavedChanges ? "Unsaved changes" : "All changes saved"}</span><AppButton onClick={onPreview}><Star size={15} /> Preview</AppButton><AppButton variant="primary" onClick={onDistribute}><Send size={14} /> Distribute</AppButton><button className="icon-button"><MoreHorizontal size={18} /></button></div>
      </div>
      <div className="builder-body">
        <aside className="builder-sidebar">
          <div className="builder-sidebar-title"><span>PROJECT CONTENTS</span><button className="icon-button"><Plus size={16} /></button></div>
          {surveys.map((item) => <button key={item.id} className={`builder-project ${item.id === survey.id ? "builder-project-current" : ""}`} onClick={() => onOpenSurvey(item)}><span className="builder-project-dot" /><span>{item.title}</span><MoreHorizontal size={15} /></button>)}
          <div className="builder-sidebar-tip"><Sparkles size={16} /><strong>Make it conversational</strong><p>Short surveys get more thoughtful responses. Aim for 3–5 questions.</p></div>
        </aside>
        <main className="builder-canvas">
          <div className="builder-canvas-header"><div><span className="eyebrow">{survey.folder.toUpperCase()}</span><div className="builder-title-input"><input aria-label="Survey title" value={survey.title} onChange={(event) => onChange({ ...survey, title: event.target.value })} /><Pencil size={15} /></div><p>Build an experience people want to share.</p></div><StatusBadge status={survey.status} /></div>
          <div className="survey-intro-card"><div className="intro-spark"><Sparkles size={18} /></div><input aria-label="Survey description" value={survey.description} onChange={(event) => onChange({ ...survey, description: event.target.value })} placeholder="Add a short introduction for your respondents…" /><span>Introduction</span></div>
          <div className="question-stack">
            {survey.questions.map((question, index) => (
              <article className="builder-question-card" key={question.id}>
                <div className="question-card-top"><div className="question-type-label"><span className={`question-type-icon type-${question.kind}`}>{question.kind === "choice" ? <ClipboardList size={15} /> : question.kind === "rating" ? <Star size={15} /> : question.kind === "text" ? <FileText size={15} /> : <Zap size={15} />}</span><span>Question {index + 1} · {question.kind === "nps" ? "Net promoter" : question.kind === "text" ? "Text entry" : question.kind}</span></div><div className="question-controls"><label className="required-toggle"><input type="checkbox" checked={question.required} onChange={(event) => updateQuestion(question.id, { required: event.target.checked })} /><span>Required</span></label><button className="icon-button" aria-label={`Move question ${index + 1} up`} disabled={index === 0} onClick={() => moveQuestion(question.id, -1)}>↑</button><button className="icon-button" aria-label={`Move question ${index + 1} down`} disabled={index === survey.questions.length - 1} onClick={() => moveQuestion(question.id, 1)}>↓</button><button className="icon-button" aria-label={`Remove question ${index + 1}`} onClick={() => removeQuestion(question.id)}><X size={16} /></button></div></div>
                <textarea className="question-prompt-input" aria-label={`Question ${index + 1} prompt`} value={question.prompt} onChange={(event) => updateQuestion(question.id, { prompt: event.target.value })} rows={2} />
                {question.kind === "choice" && <div className="question-options-edit"><div className="options-edit-label">Answer options <span>One per line</span></div><textarea aria-label={`Question ${index + 1} options`} value={question.choices.join("\n")} onChange={(event) => updateQuestion(question.id, { choices: event.target.value.split("\n").map((value) => value.trim()).filter(Boolean) })} rows={Math.min(Math.max(question.choices.length, 2), 5)} /></div>}
                {question.kind === "rating" && <div className="rating-builder"><div className="rating-stars">{Array.from({ length: question.scale }, (_, star) => <Star key={star} size={19} fill="currentColor" />)}</div><label>Scale <select aria-label={`Question ${index + 1} scale`} value={question.scale} onChange={(event) => updateQuestion(question.id, { scale: Number(event.target.value) })}><option value={3}>1–3</option><option value={4}>1–4</option><option value={5}>1–5</option></select></label></div>}
                {question.kind === "nps" && <div className="nps-builder"><div className="nps-number-row">{Array.from({ length: 11 }, (_, score) => <span key={score}>{score}</span>)}</div><div className="nps-label-row"><span>Not at all likely</span><span>Extremely likely</span></div></div>}
                {question.kind === "text" && <div className="text-answer-placeholder"><span>Long answer text</span><i /></div>}
              </article>
            ))}
            {!survey.questions.length && <div className="empty-question"><ClipboardList size={25} /><h3>Your survey starts here</h3><p>Add your first question to begin building the experience.</p></div>}
          </div>
          <div className="add-question-card"><div><strong>Add a question</strong><p>Choose the format that fits what you want to learn.</p></div><div className="question-type-picker">{questionTypes.map(({ kind, title, icon: Icon }) => <button key={kind} onClick={() => onAddQuestion(kind)}><Icon size={15} />{title}</button>)}</div></div>
          <div className="builder-save-row"><div><ShieldCheck size={15} /> Responses are anonymous in this demo.</div><AppButton variant="primary" onClick={onSave} disabled={saving || !hasUnsavedChanges}>{saving ? "Saving…" : "Save changes"}</AppButton></div>
        </main>
        <aside className="builder-inspector">
          <div className="inspector-heading"><span>PROJECT SETTINGS</span><Settings size={15} /></div>
          <label className="inspector-field"><span>Project type</span><select value={survey.folder} onChange={(event) => onChange({ ...survey, folder: event.target.value })}><option>Customer experience</option><option>Product research</option><option>Support</option><option>Digital experience</option><option>Employee experience</option></select></label>
          <label className="inspector-field"><span>Project status</span><select value={survey.status} onChange={(event) => onChange({ ...survey, status: event.target.value as SurveyRecord["status"] })}><option value="draft">Draft</option><option value="active">Active</option><option value="closed">Closed</option></select></label>
          <div className="inspector-divider" />
          <div className="inspector-heading"><span>QUESTION FLOW</span><span>{survey.questions.length}</span></div>
          <div className="question-flow">{survey.questions.map((question, index) => <div key={question.id}><span>{index + 1}</span><p>{question.prompt}</p></div>)}</div>
          <div className="inspector-tip"><Zap size={15} /><strong>Pro tip</strong><p>Use a mix of rating and open-text questions for balanced feedback.</p></div>
        </aside>
      </div>
    </div>
  );
}

function Analytics({
  dashboard,
  surveys,
  onViewResponses,
}: {
  dashboard: DashboardData;
  surveys: SurveyRecord[];
  onViewResponses: () => void;
}) {
  const totalSentiment = Math.max(dashboard.totalResponses, 1);
  return (
    <div className="page-content">
      <PageHeading eyebrow="ANALYTICS" title="Experience dashboard" description="A clear view of how the customer experience is changing." actions={<><button className="select-like"><CalendarDaysFallback /> Last 30 days <ChevronDown size={14} /></button><AppButton><Download size={15} /> Export report</AppButton></>} />
      <div className="analytics-kpis">
        <article><span>Responses</span><strong>{dashboard.totalResponses.toLocaleString()}</strong><small className="positive-note"><ArrowUpRight size={13} /> {dashboard.responseChange}% from last period</small></article>
        <article><span>Customer satisfaction</span><strong>{dashboard.averageSatisfaction.toFixed(1)}<small>/ 5</small></strong><small className="positive-note"><ArrowUpRight size={13} /> +0.3 from last period</small></article>
        <article><span>Net promoter score</span><strong>{dashboard.nps}</strong><small className="positive-note"><ArrowUpRight size={13} /> +8 points from last period</small></article>
        <article><span>Active listening posts</span><strong>{dashboard.activeSurveys}</strong><small>Across {surveys.length} total projects</small></article>
      </div>
      <div className="overview-grid analytics-main-grid">
        <section className="panel trend-panel analytics-trend"><div className="panel-heading"><div><h2>Response volume</h2><p>Weekly responses across all active projects</p></div><button className="select-like">Responses <ChevronDown size={14} /></button></div><div className="chart-legend"><span><i className="legend-dot violet-dot" /> Responses</span><span><i className="legend-dot mint-dot" /> Satisfaction score</span></div><TrendChart dashboard={dashboard} /><div className="chart-footnote"><span>6-week rolling view</span><span className="trend-comparison"><ArrowUpRight size={14} /> Trending up</span></div></section>
        <section className="panel analytics-sentiment"><div className="panel-heading"><div><h2>Sentiment mix</h2><p>Across all recorded feedback</p></div><button className="icon-button"><MoreHorizontal size={17} /></button></div><div className="sentiment-donut-wrap"><div className="sentiment-donut" style={{ background: `conic-gradient(#42a890 0 ${dashboard.sentiment.positive / totalSentiment * 100}%, #e8ad58 ${dashboard.sentiment.positive / totalSentiment * 100}% ${(dashboard.sentiment.positive + dashboard.sentiment.neutral) / totalSentiment * 100}%, #dd777d ${(dashboard.sentiment.positive + dashboard.sentiment.neutral) / totalSentiment * 100}% 100%)` }}><div><strong>{dashboard.totalResponses}</strong><span>responses</span></div></div></div><div className="donut-legend">{(["positive", "neutral", "negative"] as const).map((item) => <div key={item}><span className={`legend-dot ${item}-dot`} />{item}<strong>{dashboard.sentiment[item]}</strong></div>)}</div></section>
      </div>
      <section className="panel analytics-table-panel"><div className="panel-heading"><div><h2>Project performance</h2><p>Response volume by experience program</p></div><button className="text-button" onClick={onViewResponses}>Explore responses <ArrowRight size={14} /></button></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Project</th><th>Responses</th><th>Completion rate</th><th>Progress</th></tr></thead><tbody>{dashboard.surveyBreakdown.map((row) => <tr key={row.surveyId}><td><strong className="table-project-title">{row.title}</strong></td><td>{row.responses}</td><td>{row.rate}%</td><td><div className="mini-progress"><i style={{ width: `${row.rate}%` }} /></div></td></tr>)}</tbody></table></div></section>
    </div>
  );
}

function CalendarDaysFallback() {
  return <span className="calendar-fallback">30d</span>;
}

function TextInsights({
  dashboard,
  responses,
  onExplore,
}: {
  dashboard: DashboardData;
  responses: ResponseRecord[];
  onExplore: (theme?: string) => void;
}) {
  const themeIcons = [Sparkles, MessageCircle, Zap, Star, Activity];
  return (
    <div className="page-content">
      <PageHeading eyebrow="TEXT INSIGHTS" title="What customers are saying" description="Themes from open-text feedback, grouped to make the signal easier to spot." actions={<AppButton onClick={() => onExplore()}><MessageCircle size={15} /> Explore all feedback</AppButton>} />
      <div className="insight-highlight"><div className="highlight-icon"><Sparkles size={20} /></div><div><strong>Customers love how easy it feels to get started.</strong><p>Ease of setup is the most-mentioned positive theme this period. Clearer guidance is the biggest opportunity.</p></div><span className="highlight-confidence">AI-powered summary <Sparkles size={13} /></span></div>
      <div className="theme-grid">
        {dashboard.themes.map((theme, index) => {
          const Icon = themeIcons[index % themeIcons.length];
          return <button className="theme-card" key={theme.name} onClick={() => onExplore(theme.name)}><div className={`theme-icon theme-${index % 4}`}><Icon size={18} /></div><div className="theme-card-top"><span>{theme.sentiment === "negative" ? "Opportunity" : "Theme"}</span><span>{theme.count} mentions</span></div><h2>{theme.name}</h2><p>{theme.sentiment === "negative" ? "Customers are asking for a smoother, more guided experience." : "A recurring signal in recent customer feedback."}</p><div className="theme-card-footer"><SentimentBadge sentiment={theme.sentiment} /><span>View feedback <ArrowRight size={13} /></span></div></button>;
        })}
      </div>
      <section className="panel quotes-panel"><div className="panel-heading"><div><h2>Recent verbatims</h2><p>Unedited comments from your synthetic dataset</p></div><button className="text-button" onClick={() => onExplore()}>View all <ArrowRight size={14} /></button></div><div className="quote-list">{responses.slice(0, 4).map((response) => <article key={response.id}><span className="quote-mark">“</span><div><p>{response.feedback}</p><small>{response.theme} · {dateLabel(response.createdAt)}</small></div><SentimentBadge sentiment={response.sentiment} /></article>)}</div></section>
    </div>
  );
}

function Audiences({
  segments,
  onFilter,
  onCreate,
}: {
  segments: (SegmentRecord & { responseCount?: number })[];
  onFilter: (segmentId: string) => void;
  onCreate: () => void;
}) {
  return (
    <div className="page-content">
      <PageHeading eyebrow="AUDIENCES" title="Understand every audience" description="Compare feedback by customer segment and see what matters to each group." actions={<><AppButton onClick={() => onFilter("all")}><Filter size={15} /> Explore responses</AppButton><AppButton variant="primary" onClick={onCreate}><Plus size={15} /> New segment</AppButton></>} />
      <div className="audience-note"><Users size={18} /><div><strong>Audience segments are synthetic</strong><p>These sample groups are local demo filters, not linked to real customer records.</p></div><ShieldCheck size={17} /></div>
      <div className="audience-grid">
        {segments.map((segment) => <button className="audience-card" key={segment.id} onClick={() => onFilter(segment.id)}><div className="audience-card-top"><span className="audience-color" style={{ background: segment.color }}><Users size={17} /></span><MoreHorizontal size={18} /></div><h2>{segment.name}</h2><p>{segment.description}</p><div className="audience-card-bottom"><span><strong>{segment.responseCount ?? 0}</strong> responses</span><span>View feedback <ArrowRight size={13} /></span></div></button>)}
      </div>
      <section className="panel segment-table-panel"><div className="panel-heading"><div><h2>Segment definitions</h2><p>Saved audience filters for this workspace</p></div><span className="saved-filter-tag"><Filter size={13} /> {segments.length} saved filters</span></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Audience</th><th>Definition</th><th>Responses</th><th>Action</th></tr></thead><tbody>{segments.map((segment) => <tr key={segment.id}><td><span className="segment-name"><i style={{ background: segment.color }} />{segment.name}</span></td><td>{segment.description}</td><td>{segment.responseCount ?? 0}</td><td><button className="text-button" onClick={() => onFilter(segment.id)}>View responses <ArrowRight size={13} /></button></td></tr>)}</tbody></table></div></section>
    </div>
  );
}

function SettingsPage({
  settings,
  saving,
  onSave,
  onChange,
}: {
  settings: WorkspaceSettings;
  saving: boolean;
  onSave: () => void;
  onChange: (settings: WorkspaceSettings) => void;
}) {
  return (
    <div className="page-content">
      <PageHeading eyebrow="WORKSPACE" title="Settings" description="Manage workspace details, privacy, and local demo behavior." />
      <div className="settings-layout">
        <nav className="settings-nav"><button className="settings-nav-active"><Settings size={15} /> General</button><button><ShieldCheck size={15} /> Privacy & security</button><button><Bell size={15} /> Notifications</button></nav>
        <section className="panel settings-panel"><div className="settings-section-head"><div><h2>Workspace profile</h2><p>These details are for the local demo workspace only.</p></div></div><label className="settings-field"><span>Workspace name</span><input value={settings.workspaceName} onChange={(event) => onChange({ ...settings, workspaceName: event.target.value })} /></label><label className="settings-field"><span>Organization</span><input value={settings.organization} onChange={(event) => onChange({ ...settings, organization: event.target.value })} /></label><label className="settings-field"><span>Default language</span><select value={settings.defaultLanguage} onChange={(event) => onChange({ ...settings, defaultLanguage: event.target.value })}><option>English</option><option>French</option><option>Spanish</option></select></label><div className="settings-divider" /><div className="settings-section-head"><div><h2>Privacy & data</h2><p>Keep this reference app safe for local exploration.</p></div></div><label className="settings-field"><span>Response retention</span><select value={settings.retentionDays} onChange={(event) => onChange({ ...settings, retentionDays: Number(event.target.value) })}><option value={90}>90 days</option><option value={180}>180 days</option><option value={365}>1 year</option></select></label><div className="privacy-setting-row"><div className="privacy-setting-icon"><ShieldCheck size={17} /></div><div><strong>Anonymous responses</strong><p>Respondent identity fields are not collected or stored.</p></div><span className="locked-toggle"><Check size={14} /> Always on</span></div><div className="privacy-setting-row"><div className="privacy-setting-icon"><Send size={17} /></div><div><strong>Distribution mode</strong><p>All send and response actions stay local and simulated.</p></div><span className="local-mode-pill">Local simulation</span></div><div className="settings-footer"><span>Settings save to the local MongoDB workspace.</span><AppButton variant="primary" onClick={onSave} disabled={saving}>{saving ? "Saving…" : "Save settings"}</AppButton></div></section>
      </div>
    </div>
  );
}

function ActivityPage({ events }: { events: AuditRecord[] }) {
  return (
    <div className="page-content">
      <PageHeading
        eyebrow="WORKSPACE HISTORY"
        title="Activity"
        description="A local audit trail of survey and workspace changes."
      />
      <section className="panel activity-panel">
        <div className="panel-heading">
          <div><h2>Recent activity</h2><p>Seeded demo events and actions from this session</p></div>
          <span className="saved-filter-tag"><History size={14} /> {events.length} events</span>
        </div>
        <div className="activity-list">
          {events.map((event) => (
            <article className="activity-row" key={event.id}>
              <span className={`activity-event-icon ${event.source === "seed" ? "activity-seed" : ""}`}><Activity size={16} /></span>
              <div><strong>{event.action}</strong><p>{event.detail}</p></div>
              <time dateTime={event.createdAt}>{dateLabel(event.createdAt)}</time>
            </article>
          ))}
          {!events.length && <div className="empty-inline">Workspace changes will appear here.</div>}
        </div>
      </section>
      <div className="privacy-note"><ShieldCheck size={15} /> Activity is stored in this local MongoDB database.</div>
    </div>
  );
}

export default function ExperienceApp() {
  const [view, setView] = useState<View>("overview");
  const [surveys, setSurveys] = useState<SurveyRecord[]>([]);
  const [responses, setResponses] = useState<ResponseRecord[]>([]);
  const [segments, setSegments] = useState<(SegmentRecord & { responseCount?: number })[]>([]);
  const [activity, setActivity] = useState<AuditRecord[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData>(emptyDashboard);
  const [settings, setSettings] = useState<WorkspaceSettings>(emptySettings);
  const [draft, setDraft] = useState<SurveyRecord | null>(null);
  const [filter, setFilter] = useState<FilterState>({
    surveyId: "all",
    segmentId: "all",
    channel: "all",
    sentiment: "all",
    fromDate: "",
    toDate: "",
    minScore: "",
    maxScore: "",
    query: "",
  });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewSubmitted, setPreviewSubmitted] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, string>>({});
  const [distributionOpen, setDistributionOpen] = useState(false);
  const [segmentModalOpen, setSegmentModalOpen] = useState(false);
  const [segmentDraft, setSegmentDraft] = useState({ name: "", description: "", color: "#5b67e8" });
  const [previewError, setPreviewError] = useState("");
  const previewOpenedFromLink = useRef(false);
  const [simulationCount, setSimulationCount] = useState(12);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [surveyPayload, responsePayload, segmentPayload, dashboardPayload, settingsPayload, activityPayload] = await Promise.all([
        fetch("/api/surveys", { cache: "no-store" }).then((response) => readJson<{ surveys: SurveyRecord[] }>(response)),
        fetch("/api/responses", { cache: "no-store" }).then((response) => readJson<{ responses: ResponseRecord[] }>(response)),
        fetch("/api/segments", { cache: "no-store" }).then((response) => readJson<{ segments: (SegmentRecord & { responseCount?: number })[] }>(response)),
        fetch("/api/dashboard", { cache: "no-store" }).then((response) => readJson<{ dashboard: DashboardData }>(response)),
        fetch("/api/settings", { cache: "no-store" }).then((response) => readJson<{ settings: WorkspaceSettings }>(response)),
        fetch("/api/activity", { cache: "no-store" }).then((response) => readJson<{ activity: AuditRecord[] }>(response)),
      ]);
      setSurveys(surveyPayload.surveys);
      setResponses(responsePayload.responses);
      setSegments(segmentPayload.segments);
      setDashboard(dashboardPayload.dashboard);
      setSettings(settingsPayload.settings);
      setActivity(activityPayload.activity);
      if (!previewOpenedFromLink.current) {
        const params = new URLSearchParams(window.location.search);
        if (params.get("preview") === "1") {
          const survey = surveyPayload.surveys.find((item) => item.id === params.get("survey"));
          if (survey) {
            previewOpenedFromLink.current = true;
            setDraft({ ...survey, questions: survey.questions.map((question) => ({ ...question })) });
            setPreviewSubmitted(false);
            setPreviewError("");
            setPreviewAnswers({});
            setPreviewOpen(true);
          }
        }
      }
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the local workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshFilteredResponses = useCallback(async (nextFilter: FilterState) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(nextFilter)) {
      if (value && value !== "all") params.set(key, value);
    }
    try {
      const payload = await readJson<{ responses: ResponseRecord[] }>(
        await fetch(`/api/responses?${params.toString()}`, { cache: "no-store" }),
      );
      setResponses(payload.responses);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load responses.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void refreshWorkspace(); }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshWorkspace]);
  useEffect(() => {
    const handle = window.setTimeout(() => { void refreshFilteredResponses(filter); }, 140);
    return () => window.clearTimeout(handle);
  }, [filter, refreshFilteredResponses]);

  const openSurvey = (survey: SurveyRecord) => {
    setDraft({ ...survey, questions: survey.questions.map((question) => ({ ...question })) });
    setView("builder");
  };

  const createSurvey = async () => {
    const title = "Untitled experience survey";
    try {
      const payload = await readJson<{ survey: SurveyRecord }>(
        await fetch("/api/surveys", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            description: "A short survey to learn more about the experience.",
            status: "draft",
            folder: "Customer experience",
            questions: [makeQuestion("rating")],
          }),
        }),
      );
      setSurveys((current) => [payload.survey, ...current]);
      setDraft(payload.survey);
      setView("builder");
      notify("New project created");
    } catch (createError) {
      notify(createError instanceof Error ? createError.message : "Unable to create project");
    }
  };

  const saveSurvey = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const payload = await readJson<{ survey: SurveyRecord }>(
        await fetch(`/api/surveys/${encodeURIComponent(draft.id)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: draft.title,
            description: draft.description,
            status: draft.status,
            folder: draft.folder,
            questions: draft.questions,
          }),
        }),
      );
      setDraft(payload.survey);
      setSurveys((current) => current.map((survey) => survey.id === payload.survey.id ? payload.survey : survey));
      notify("Survey changes saved");
    } catch (saveError) {
      notify(saveError instanceof Error ? saveError.message : "Unable to save survey");
    } finally {
      setSaving(false);
    }
  };

  const toggleSurveyStatus = async (survey: SurveyRecord) => {
    const nextStatus: SurveyRecord["status"] = survey.status === "active" ? "closed" : "active";
    try {
      const payload = await readJson<{ survey: SurveyRecord }>(
        await fetch(`/api/surveys/${encodeURIComponent(survey.id)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }),
      );
      setSurveys((current) => current.map((item) => item.id === survey.id ? payload.survey : item));
      notify(`Project ${nextStatus === "active" ? "activated" : "closed"}`);
    } catch (statusError) {
      notify(statusError instanceof Error ? statusError.message : "Could not update project");
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      const payload = await readJson<{ settings: WorkspaceSettings }>(
        await fetch("/api/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(settings),
        }),
      );
      setSettings(payload.settings);
      notify("Workspace settings saved");
    } catch (settingsError) {
      notify(settingsError instanceof Error ? settingsError.message : "Unable to save settings");
    } finally {
      setSaving(false);
    }
  };

  const createSegment = async () => {
    try {
      const payload = await readJson<{ segment: SegmentRecord }>(
        await fetch("/api/segments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(segmentDraft),
        }),
      );
      setSegments((current) => [...current, { ...payload.segment, responseCount: 0 }]);
      setSegmentDraft({ name: "", description: "", color: "#5b67e8" });
      setSegmentModalOpen(false);
      await refreshWorkspace();
      notify("Audience segment created");
    } catch (segmentError) {
      notify(segmentError instanceof Error ? segmentError.message : "Unable to create segment");
    }
  };

  const runSimulation = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      let survey = draft;
      if (survey.status !== "active") {
        const activated = await readJson<{ survey: SurveyRecord }>(
          await fetch(`/api/surveys/${encodeURIComponent(survey.id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...survey, status: "active" }),
          }),
        );
        survey = activated.survey;
        setDraft(survey);
        setSurveys((current) => current.map((item) => item.id === survey.id ? survey : item));
      }
      const payload = await readJson<{ count: number; message: string }>(
        await fetch("/api/distribution/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ surveyId: survey.id, count: simulationCount }),
        }),
      );
      setDistributionOpen(false);
      await refreshWorkspace();
      await refreshFilteredResponses(filter);
      setView("responses");
      notify(`${payload.count} synthetic responses added · no invitations sent`);
    } catch (simulationError) {
      notify(simulationError instanceof Error ? simulationError.message : "Simulation could not run");
    } finally {
      setSaving(false);
    }
  };

  const addQuestion = (kind: SurveyQuestion["kind"]) => {
    if (!draft) return;
    setDraft({ ...draft, questions: [...draft.questions, makeQuestion(kind)] });
  };

  const openPreview = () => {
    setPreviewSubmitted(false);
    setPreviewError("");
    setPreviewAnswers({});
    setPreviewOpen(true);
  };

  const submitPreview = () => {
    const missing = draft?.questions.find(
      (question) => question.required && !previewAnswers[question.id]?.trim(),
    );
    if (missing) {
      setPreviewError("Please answer the required questions before continuing.");
      return;
    }
    setPreviewError("");
    setPreviewSubmitted(true);
  };

  const copyLocalPreview = async () => {
    const localUrl = `${window.location.origin}/?survey=${encodeURIComponent(draft?.id ?? "")}&preview=1`;
    try {
      await navigator.clipboard.writeText(localUrl);
      notify("Local preview URL copied");
    } catch {
      notify(localUrl);
    }
  };

  const exportUrl = useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(filter).forEach(([key, value]) => {
      if (value && value !== "all") params.set(key, value);
    });
    return `/api/responses/export?${params.toString()}`;
  }, [filter]);

  const filteredSearch = search.trim().toLowerCase();
  const currentTitle = navItems.find((item) => item.id === view)?.label ?? (view === "builder" ? "Survey builder" : "Workspace");

  return (
    <div className="workspace-shell">
      <aside className={`app-sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="brand-lockup"><div className="brand-symbol"><span /><span /><span /></div><div className="brand-name">qualtrics<span>XM</span></div><button className="sidebar-collapse" aria-label="Collapse navigation"><Menu size={17} /></button></div>
        <button className="workspace-switcher"><span className="workspace-avatar">N</span><span><strong>{settings.workspaceName}</strong><small>{settings.organization}</small></span><ChevronDown size={15} /></button>
        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="primary-nav">
          {navItems.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${view === id || (id === "surveys" && view === "builder") ? "nav-item-active" : ""}`} onClick={() => { setView(id); setMobileNavOpen(false); }}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{id === "responses" && <span className="nav-count">{dashboard.totalResponses}</span>}</button>)}
        </nav>
        <div className="sidebar-divider" />
        <button className={`nav-item ${view === "settings" ? "nav-item-active" : ""}`} onClick={() => { setView("settings"); setMobileNavOpen(false); }}><Settings size={17} strokeWidth={1.8} /><span>Settings</span></button>
        <div className="sidebar-spacer" />
        <div className="sidebar-demo-card"><div className="demo-card-icon"><Zap size={15} /></div><strong>Your XM demo workspace</strong><p>Explore the experience platform using safe, synthetic data.</p><span><span className="live-dot" /> Local demo</span></div>
        <button className="sidebar-profile"><span className="profile-avatar">MC</span><span><strong>Maya Chen</strong><small>Workspace admin</small></span><MoreHorizontal size={17} /></button>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setMobileNavOpen((open) => !open)} aria-label="Open navigation"><Menu size={19} /></button>
          <div className="topbar-breadcrumb"><span>Northstar Labs</span><ChevronRight size={14} /><strong>{currentTitle}</strong></div>
          <div className="topbar-spacer" />
          <label className="topbar-search"><Search size={15} /><input aria-label="Search projects" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search anything…" /><kbd>⌘ K</kbd></label>
          <button className="topbar-help" aria-label="Help"><CircleHelp size={17} /></button>
          <button className="topbar-bell" aria-label="Notifications"><Bell size={17} /><i /></button>
          <span className="topbar-avatar">MC</span>
        </header>
        {error && <div className="connection-banner"><span><ShieldCheck size={16} /> {error}</span><button onClick={() => void refreshWorkspace()}>Retry</button></div>}
        {loading && !surveys.length ? <div className="loading-screen"><span className="loading-spinner" /><strong>Loading your experience workspace…</strong><small>Connecting to local MongoDB</small></div> : (
          <>
            {view === "overview" && <Overview dashboard={dashboard} surveys={surveys} responses={responses} segments={segments} onOpenSurvey={openSurvey} onView={setView} onCreate={() => void createSurvey()} />}
            {view === "surveys" && <SurveyLibrary surveys={surveys.filter((survey) => !filteredSearch || survey.title.toLowerCase().includes(filteredSearch))} responseCounts={Object.fromEntries(dashboard.surveyBreakdown.map((item) => [item.surveyId, item.responses]))} onOpen={openSurvey} onToggle={(survey) => void toggleSurveyStatus(survey)} onCreate={() => void createSurvey()} />}
            {view === "builder" && draft && <SurveyBuilder survey={draft} surveys={surveys} saving={saving} onSave={() => void saveSurvey()} onBack={() => setView("surveys")} onPreview={openPreview} onDistribute={() => setDistributionOpen(true)} onChange={setDraft} onAddQuestion={addQuestion} onOpenSurvey={openSurvey} />}
            {view === "responses" && <ResponseExplorer responses={responses} surveys={surveys} segments={segments} filter={filter} onFilter={setFilter} exportUrl={exportUrl} />}
            {view === "analytics" && <Analytics dashboard={dashboard} surveys={surveys} onViewResponses={() => setView("responses")} />}
            {view === "feedback" && <TextInsights dashboard={dashboard} responses={responses} onExplore={(theme) => { setFilter({ ...filter, query: theme ?? "" }); setView("responses"); }} />}
            {view === "audiences" && <Audiences segments={segments} onFilter={(segmentId) => { setFilter({ ...filter, segmentId }); setView("responses"); }} onCreate={() => setSegmentModalOpen(true)} />}
            {view === "activity" && <ActivityPage events={activity} />}
            {view === "settings" && <SettingsPage settings={settings} saving={saving} onSave={() => void saveSettings()} onChange={setSettings} />}
          </>
        )}
        <footer className="app-footer"><span>Qualtrics-inspired local reference</span><span>All content is fictional · No external surveys are sent</span></footer>
      </div>
      {previewOpen && draft && <Modal title="Preview survey" subtitle="This is a local preview. Responses here are not saved." onClose={() => setPreviewOpen(false)} wide><div className="preview-survey-top"><div className="preview-brand-mark"><span /><span /><span /></div><span>Northstar Labs</span><span className="preview-progress">{draft.questions.length} questions</span></div>{previewSubmitted ? <div className="preview-thanks"><span><Check size={22} /></span><h3>Thank you for sharing</h3><p>Your preview response was not saved to the response database.</p><AppButton variant="primary" onClick={() => setPreviewOpen(false)}>Done</AppButton></div> : <div className="preview-survey-body"><span className="eyebrow">CUSTOMER EXPERIENCE</span><h3>{draft.title}</h3><p className="preview-intro">{draft.description}</p>{draft.questions.map((question, index) => <QuestionPreview key={question.id} question={question} index={index} answer={previewAnswers[question.id] ?? ""} onAnswer={(value) => setPreviewAnswers({ ...previewAnswers, [question.id]: value })} />)}{previewError && <p className="form-error" role="alert">{previewError}</p>}<div className="preview-submit-row"><span>Estimated time: 2 minutes</span><AppButton variant="primary" onClick={submitPreview}>Submit preview <ArrowRight size={15} /></AppButton></div></div>}</Modal>}
      {segmentModalOpen && <Modal title="Create an audience segment" subtitle="Segments are local labels for synthetic demo responses." onClose={() => setSegmentModalOpen(false)}><div className="segment-form"><label className="settings-field"><span>Segment name</span><input autoFocus value={segmentDraft.name} onChange={(event) => setSegmentDraft({ ...segmentDraft, name: event.target.value })} placeholder="e.g. Mobile app users" /></label><label className="settings-field"><span>Description</span><input value={segmentDraft.description} onChange={(event) => setSegmentDraft({ ...segmentDraft, description: event.target.value })} placeholder="What makes this audience distinct?" /></label><label className="segment-color-field"><span>Label color</span><input type="color" value={segmentDraft.color} onChange={(event) => setSegmentDraft({ ...segmentDraft, color: event.target.value })} /></label><div className="modal-actions"><AppButton onClick={() => setSegmentModalOpen(false)}>Cancel</AppButton><AppButton variant="primary" disabled={segmentDraft.name.trim().length < 2} onClick={() => void createSegment()}><Plus size={14} /> Create segment</AppButton></div></div></Modal>}
      {distributionOpen && draft && <Modal title="Local distribution simulation" subtitle="Preview the distribution setup before generating synthetic feedback." onClose={() => setDistributionOpen(false)}><div className="distribution-context"><span className="distribution-icon"><Send size={18} /></span><div><strong>{draft.title}</strong><small>{draft.questions.length} questions · local project</small></div></div><div className="distribution-option"><div className="distribution-option-icon"><Link size={16} /></div><div><strong>Preview link</strong><small>Local-only preview URL</small></div><button className="copy-link-button" onClick={() => void copyLocalPreview()}><Copy size={14} /> Copy</button></div><label className="settings-field simulation-count"><span>Generate synthetic responses</span><select value={simulationCount} onChange={(event) => setSimulationCount(Number(event.target.value))}><option value={6}>6 responses</option><option value={12}>12 responses</option><option value={24}>24 responses</option></select></label><div className="simulation-warning"><ShieldCheck size={16} /><span>This simulation creates fictional, anonymous data in local MongoDB. It does not send emails, contact real people, or collect personal details.</span></div><div className="modal-actions"><AppButton onClick={() => setDistributionOpen(false)}>Cancel</AppButton><AppButton variant="primary" disabled={saving} onClick={() => void runSimulation()}><Play size={14} /> {saving ? "Simulating…" : "Run simulation"}</AppButton></div></Modal>}
      {toast && <div className="toast-message"><span><Check size={15} /></span>{toast}</div>}
    </div>
  );
}

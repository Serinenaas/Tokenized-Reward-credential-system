import { Link } from "react-router-dom";
import { CalendarDays, MapPin } from "lucide-react";
import { useApi } from "../../hooks/useApi";
import { EmptyState, ErrorState, Loader, PageHeader, StatusPill } from "../../components/ui";
import EventCover from "../../components/EventCover";
import { CATEGORY_LABEL, eventPhase, fmtDate } from "../../utils/format";

export default function MyEvents() {
  const { data, loading, error, reload } = useApi("/events?mine=true&status=ALL&pageSize=100");
  if (loading) return <Loader />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return (
    <div>
      <PageHeader title="My events" description="Events the administration has assigned to you." />
      {!data.items.length ? (
        <div className="card"><EmptyState icon={CalendarDays} title="No events assigned yet" message="When the administrator assigns you to an event, it will appear here." /></div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {data.items.map((e) => (
            <Link to={`/organizer/events/${e.id}`} key={e.id} className="card overflow-hidden transition hover:border-royal-200">
              <EventCover event={e} className="h-28" />
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-violet-600">{CATEGORY_LABEL[e.category]}</span>
                  {e.status === "ARCHIVED" ? <StatusPill status="ARCHIVED" /> : <span className="text-xs text-mist-500">{eventPhase(e)}</span>}
                </div>
                <h3 className="mt-1 text-lg font-bold">{e.title}</h3>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-mist-600"><CalendarDays className="h-4 w-4" /> {fmtDate(e.startDate)}</p>
                {e.location && <p className="mt-1 flex items-center gap-1.5 text-sm text-mist-600"><MapPin className="h-4 w-4" /> {e.location}</p>}
                <div className="mt-4 flex items-center justify-between border-t border-mist-100 pt-3 text-sm">
                  <span className="text-mist-600">{e.participantCount} registered</span>
                  <span className="font-display font-bold text-navy-900">{e.points} pts each</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

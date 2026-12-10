import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, QrCode, Users,
  ShieldCheck, Armchair, Search, Film, Music4, Cpu, MapPin, Calendar, Ticket, TrendingUp, Bot
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { GlassCard, NeonButton, StatusBadge } from '../components/ui/GlassUI.jsx';
import { EventCard } from '../components/events/EventCard.jsx';
import { formatINR } from '../utils/format.js';

export function LandingPage({ onOpenCopilot }) {
  const { user, isAuthenticated } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [featuredEvents, setFeaturedEvents] = useState([]);
  const [spotlightShow, setSpotlightShow] = useState(null);
  const [heroSearch, setHeroSearch] = useState('');

  const loadFeatured = useCallback(() => {
    apiRequest('/events?featured=true')
      .then((res) => {
        const now = Date.now();
        const list = (res.events || []).filter(
          (ev) => !['draft', 'completed', 'cancelled'].includes(ev.status) && (!ev.endDate || new Date(ev.endDate).getTime() > now)
        );
        setFeaturedEvents(list.slice(0, 3));
        const withSeats = list.find((e) => e.seatMap?.enabled) || list[0] || null;
        setSpotlightShow(withSeats);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadFeatured();
    const pruneTimer = setInterval(() => {
      const now = Date.now();
      setFeaturedEvents((prev) => prev.filter((ev) => !ev.endDate || new Date(ev.endDate).getTime() > now));
      setSpotlightShow((prev) => (prev && prev.endDate && new Date(prev.endDate).getTime() <= now ? null : prev));
    }, 30000);
    return () => clearInterval(pruneTimer);
  }, [loadFeatured]);

  useEffect(() => {
    if (!socket) return;
    const onExpired = () => loadFeatured();
    socket.on('events:expired', onExpired);
    return () => socket.off('events:expired', onExpired);
  }, [socket, loadFeatured]);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const q = heroSearch.trim();
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  const collections = [
    { title: 'Symphonic & Live Music', sub: 'Arena concerts & acoustic evenings across Mumbai', icon: Music4, query: 'Mumbai' },
    { title: 'AI & Tech Forums', sub: 'Keynotes, engineering tracks & labs in Bengaluru', icon: Cpu, query: 'Bengaluru' },
    { title: 'Founders Conclaves', sub: 'Leadership salons & VC roundtables in New Delhi', icon: TrendingUp, query: 'New Delhi' },
    { title: 'Gala Film Premieres', sub: 'Reserved recliner IMAX screenings in Hyderabad', icon: Film, query: 'Hyderabad' }
  ];

  const spotlightImg = spotlightShow?.coverImage || '/images/events/ai-summit-bengaluru.jpg';

  return (
    <div className="space-y-16 pb-14 pt-8">
      {/* Clean Hero Section */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <h1 className="text-3xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight leading-[1.08] font-display text-[#141413]">
              India&apos;s Premier Stage for{' '}
              <span className="brand-gradient-text">Concerts, Summits &amp; Live Experiences.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#6B6B73] leading-relaxed max-w-2xl">
              Reserve handpicked arena seats, executive summit passes, and bespoke cultural evenings across India&apos;s finest auditoriums and convention venues.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link to="/explore">
                <NeonButton variant="cyan" size="lg">
                  Explore Upcoming Shows <ArrowRight className="w-4 h-4" />
                </NeonButton>
              </Link>
              <Link to={isAuthenticated ? '/dashboard' : '/auth'}>
                <NeonButton variant="glass" size="lg">
                  {isAuthenticated
                    ? user?.role === 'attendee'
                      ? 'My Digital Passes'
                      : 'Open Workspace'
                    : 'Sign In'}
                </NeonButton>
              </Link>
              <NeonButton variant="glass" size="lg" onClick={onOpenCopilot}>
                <Bot className="w-4 h-4 text-[#D97706]" /> Ask Event Concierge
              </NeonButton>
            </div>

            {/* Event Search Bar */}
            <GlassCard className="p-4 sm:p-5 space-y-3 border-[#E2DDD2]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#141413] flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-[#065F46]" /> Find Your Next Live Experience
                </span>
              </div>
              <form onSubmit={handleHeroSearch} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Try Mumbai music, Bengaluru AI summit, or venue name..."
                  className="glass-input flex-1 rounded-xl px-4 py-2.5 text-sm"
                />
                <NeonButton type="submit" variant="emerald" size="md">
                  Search Shows
                </NeonButton>
              </form>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                <span className="text-[#6B6B73] font-medium">Signature Cities:</span>
                {['Mumbai', 'Bengaluru', 'New Delhi', 'Hyderabad', 'Pune'].map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => navigate(`/explore?q=${encodeURIComponent(city)}`)}
                    className="px-2.5 py-1 rounded-full bg-[#FAF8F4] hover:bg-[#ECFDF5] border border-[#E2DDD2] hover:border-[#047857] text-[#141413] font-medium transition-colors cursor-pointer"
                  >
                    {city}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-[#6B6B73] font-medium">Popular Formats:</span>
                {['Music & Culture', 'AI & Tech', 'Design & Creative', 'Startup & VC'].map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => navigate(`/explore?q=${encodeURIComponent(topic)}`)}
                    className="px-2.5 py-1 rounded-full bg-white hover:bg-[#FFFBEB] border border-[#E2DDD2] hover:border-[#D97706] text-[#52525B] font-medium transition-colors cursor-pointer"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </GlassCard>
          </div>

          {/* Right: Live Featured Ticket-Stub Spotlight Card */}
          <div className="lg:col-span-5">
            {spotlightShow ? (
              <GlassCard className="overflow-hidden glass-elevated rounded-3xl">
                <div className="relative h-64 overflow-hidden border-b border-[#E4E4E7]">
                  <img
                    src={spotlightImg}
                    alt={spotlightShow.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#18181B]/85 via-[#18181B]/25 to-transparent" />
                  <div className="absolute top-4 right-4 flex items-center justify-end">
                    <StatusBadge color="rose">{spotlightShow.status === 'live' ? 'Live Now' : 'Bookings Open'}</StatusBadge>
                  </div>
                  <div className="absolute bottom-4 left-5 right-5 space-y-1">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-white/90 text-[#065F46]">
                      {spotlightShow.category}
                    </span>
                    <h3 className="text-xl font-extrabold text-white font-display leading-snug">{spotlightShow.title}</h3>
                    <p className="text-xs text-white/90 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#34D399]" />
                      {spotlightShow.venue?.name} • {spotlightShow.venue?.city}
                    </p>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center text-xs">
                    {(spotlightShow.seatMap?.sections?.length
                      ? spotlightShow.seatMap.sections
                      : spotlightShow.ticketTiers || []
                    ).slice(0, 3).map((item) => (
                      <div key={item.name} className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7]">
                        <p className="text-[#71717A] truncate text-[11px]">{item.name}</p>
                        <p className="font-mono font-bold text-[#18181B] mt-0.5">
                          {item.price === 0 ? 'Free' : formatINR(item.price)}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-3.5 border-t border-dashed border-[#D8D3C6]">
                    <div className="text-xs text-[#71717A] flex items-center gap-1.5 font-mono">
                      <Calendar className="w-3.5 h-3.5 text-[#065F46]" />
                      <span>
                        {spotlightShow.startDate
                          ? new Date(spotlightShow.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                          : 'Upcoming'}
                      </span>
                    </div>
                    {user?.role !== 'vendor' && (
                      <NeonButton
                        variant="emerald"
                        size="sm"
                        onClick={() => navigate(`/events/${spotlightShow._id}`)}
                      >
                        <Ticket className="w-4 h-4" /> Reserve Seats &rarr;
                      </NeonButton>
                    )}
                  </div>
                </div>
              </GlassCard>
            ) : (
              <GlassCard className="p-8 space-y-4 text-center">
                <Ticket className="w-10 h-10 text-[#065F46] mx-auto" />
                <h3 className="text-xl font-bold text-[#18181B] font-display">Host or Discover Live Events</h3>
                <p className="text-sm text-[#71717A]">
                  Browse upcoming summits, concerts, and exhibitions across India or launch your own show in minutes.
                </p>
                <div className="flex justify-center gap-3 pt-2">
                  <Link to="/explore">
                    <NeonButton variant="cyan" size="sm">Explore Events</NeonButton>
                  </Link>
                  <Link to="/partners">
                    <NeonButton variant="glass" size="sm">Host an Event</NeonButton>
                  </Link>
                </div>
              </GlassCard>
            )}
          </div>
        </div>
      </section>

      {/* City Editions */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-[#B45309] font-semibold">City Editions</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#141413] font-display mt-1">Signature Hubs Across India</h2>
          </div>
          <Link to="/explore" className="text-xs font-semibold text-[#065F46] hover:underline">
            Browse full directory →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {collections.map((c) => (
            <button
              key={c.title}
              onClick={() => navigate(`/explore?q=${encodeURIComponent(c.query)}`)}
              className="text-left bg-white border border-[#E6E2D8] glass-panel-hover rounded-2xl p-5 space-y-3 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#ECFDF5] to-[#FEF3C7]/60 border border-[#A7F3D0] flex items-center justify-center text-[#065F46]">
                <c.icon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-[#141413] font-display text-base">{c.title}</h3>
                <p className="text-xs text-[#6B6B73] mt-1 leading-relaxed">{c.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Events */}
      {featuredEvents.length > 0 && (
        <section className="max-w-[1400px] mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#B45309] font-semibold">Featured Events</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#141413] font-display mt-1">
                Highlighted Summits &amp; Live Performances
              </h2>
            </div>
            <Link to="/explore">
              <NeonButton variant="glass" size="sm">View All Shows</NeonButton>
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featuredEvents.map((ev) => (
              <EventCard key={ev._id} event={ev} />
            ))}
          </div>
        </section>
      )}

      {/* Platform Highlights */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#141413] font-display">
            Crafted for Effortless Live Evenings
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <GlassCard className="md:col-span-6 p-6 space-y-2.5 bg-gradient-to-br from-white to-[#FAF8F4]">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#065F46]">
              <Armchair className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-[#141413] font-display">Interactive Venue Seat Selection</h3>
            <p className="text-sm text-[#6B6B73] leading-relaxed">
              Preview exact row sightlines across amphitheaters and convention halls with live seat availability and instant reservation locks.
            </p>
          </GlassCard>

          <GlassCard className="md:col-span-6 p-6 space-y-2.5 bg-gradient-to-br from-white to-[#FAF8F4]">
            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7]/80 border border-[#FDE68A] flex items-center justify-center text-[#B45309]">
              <QrCode className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-[#141413] font-display">Verified QR Passes &amp; Seamless Gate Entry</h3>
            <p className="text-sm text-[#6B6B73] leading-relaxed">
              Receive downloadable QR E-Tickets right after checkout, track refund updates in one place, and breeze past venue scanners.
            </p>
          </GlassCard>

          <GlassCard className="md:col-span-4 p-6 space-y-2.5">
            <Users className="w-6 h-6 text-[#065F46]" />
            <h3 className="text-base font-bold text-[#141413] font-display">Showtime Polls &amp; Stage Q&amp;A</h3>
            <p className="text-xs text-[#6B6B73] leading-relaxed">
              Participate in live stage polls exclusively during ongoing shows and upvote speaker questions in real time.
            </p>
          </GlassCard>

          <GlassCard className="md:col-span-4 p-6 space-y-2.5">
            <Bot className="w-6 h-6 text-[#D97706]" />
            <h3 className="text-base font-bold text-[#141413] font-display">Dedicated AI Event Concierge</h3>
            <p className="text-xs text-[#6B6B73] leading-relaxed">
              Get instant answers on gate entry, stage schedules, ticket perks, and directions tailored specifically to the show you are viewing.
            </p>
          </GlassCard>

          <GlassCard className="md:col-span-4 p-6 space-y-2.5">
            <ShieldCheck className="w-6 h-6 text-[#065F46]" />
            <h3 className="text-base font-bold text-[#141413] font-display">Organizer &amp; Partner Studio</h3>
            <p className="text-xs text-[#6B6B73] leading-relaxed">
              Publish custom show visuals, coordinate ground staff check-in gates, and collaborate with verified stall &amp; production partners.
            </p>
          </GlassCard>
        </div>
      </section>
    </div>
  );
}

import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <section className="max-w-3xl space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-semibold text-slate-700">
          <span className="h-2 w-2 rounded-full bg-teal-600" />
          Hybrid B2C + B2B Travel Platform • Phase 1 Foundation
        </div>

        <h1 className="font-headline text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl leading-[1.12]">
          Book Your Journey. Connect Every Booking. Recover When Things Go Wrong.
        </h1>

        <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
          Plan_Hogaya unifies flights, trains, cabs, buses, hotels, and activities inside one dependency-aware
          itinerary—built for individual travelers, travel agencies, and corporate travel teams.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/register"
            className="rounded-lg bg-sky-700 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-800"
          >
            Get Started
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Sign In
          </Link>
        </div>
      </section>

      <section className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-sky-700">01 • Unified Booking</div>
          <h2 className="font-headline text-lg font-bold text-slate-900">
            Book flights, trains, cabs &amp; hotels in one place
          </h2>
          <p className="text-sm text-slate-600">
            Keep every transport leg, stay, and ground transfer inside a single master trip with transparent pricing
            and policy terms.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-teal-700">02 • Connected Itinerary</div>
          <h2 className="font-headline text-lg font-bold text-slate-900">
            Connect the entire journey into one itinerary
          </h2>
          <p className="text-sm text-slate-600">
            Represent trips as dependency graphs with explicit transfer buffers, transit durations, timezones, and
            schedule risk checks.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-700">03 • Disruption Recovery</div>
          <h2 className="font-headline text-lg font-bold text-slate-900">
            Get intelligent alternatives when disruptions occur
          </h2>
          <p className="text-sm text-slate-600">
            Trace downstream impacts, compare ranked options with refund and cost transparency, and commit authorized
            revisions safely.
          </p>
        </div>
      </section>
    </div>
  );
}

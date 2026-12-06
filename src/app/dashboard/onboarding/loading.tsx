export default function OnboardingLoading() {
  return (
    <div className="min-h-screen bg-[#fafafc] pt-24 pb-16 px-4 sm:px-6 flex items-start justify-center">
      <div className="w-full max-w-4xl bg-white border border-[#e7e7eb] rounded-2xl p-8 space-y-6 animate-pulse">
        <div className="h-5 w-48 bg-zinc-200 rounded" />
        <div className="h-8 w-80 bg-zinc-200 rounded" />
        <div className="grid grid-cols-5 gap-2">
          <div className="h-12 bg-zinc-100 rounded-xl" />
          <div className="h-12 bg-zinc-100 rounded-xl" />
          <div className="h-12 bg-zinc-100 rounded-xl" />
          <div className="h-12 bg-zinc-100 rounded-xl" />
          <div className="h-12 bg-zinc-100 rounded-xl" />
        </div>
        <div className="h-44 bg-zinc-100 rounded-xl" />
      </div>
    </div>
  );
}

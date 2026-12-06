export default function MentorLoading() {
  return (
    <div className="min-h-screen bg-[#fafafc] pt-24 pb-16 px-4 sm:px-6 flex items-start justify-center">
      <div className="w-full max-w-6xl bg-white border border-[#e7e7eb] rounded-2xl p-8 space-y-6 animate-pulse">
        <div className="h-6 w-60 bg-zinc-200 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="h-24 bg-zinc-100 rounded-xl" />
          <div className="h-24 bg-zinc-100 rounded-xl" />
          <div className="h-24 bg-zinc-100 rounded-xl" />
          <div className="h-24 bg-zinc-100 rounded-xl" />
        </div>
        <div className="h-64 bg-zinc-100 rounded-xl" />
      </div>
    </div>
  );
}

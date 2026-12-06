/** 神人卡片骨架屏：与 HeroCard 高度接近，加载/切换时占位，避免布局跳动 */
export default function HeroCardSkeleton() {
  return (
    <div className="card-comic p-5 h-[280px] overflow-hidden" aria-hidden="true">
      <div className="animate-pulse space-y-4">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <div className="h-4 w-16 bg-gray-300/80 rounded-sm" />
            <div className="h-7 w-40 bg-gray-300/80 rounded-sm" />
          </div>
          <div className="h-9 w-9 bg-gray-300/80 rounded-full" />
        </div>
        <div className="flex gap-2">
          <div className="h-6 w-14 bg-gray-300/80 rounded-sm" />
          <div className="h-6 w-14 bg-gray-300/80 rounded-sm" />
          <div className="h-6 w-14 bg-gray-300/80 rounded-sm" />
        </div>
        <div className="h-16 w-full bg-gray-300/80 rounded-sm" />
        <div className="h-6 w-full bg-gray-300/80 rounded-sm" />
      </div>
    </div>
  );
}

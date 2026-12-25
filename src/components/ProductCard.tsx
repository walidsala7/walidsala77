import React from 'react';
import { Wrench } from 'lucide-react';
import { Language, Product } from '../types';

interface ProductCardProps {
  product: Product;
  lang: Language;
  priceText: string;
  imageSrc: string;
  fallbackSrc: string;
  onSelect: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  lang,
  priceText,
  imageSrc,
  fallbackSrc,
  onSelect,
}) => {
  const isAr = lang === 'ar';
  const available = product.isAvailable !== false;
  const displayName = !isAr && product.nameEn ? product.nameEn : product.name;

  const durationLabel = product.duration
    ? product.duration
    : available
      ? isAr ? 'تسليم فوري' : 'Instant delivery'
      : isAr ? 'غير متوفر حالياً' : 'Unavailable';

  return (
    <button
      type="button"
      onClick={() => onSelect(product)}
      className={`group text-start flex flex-col justify-between gap-4 w-full h-full p-4 rounded-xl border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
        available
          ? 'bg-white dark:bg-[#171A21] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/25 hover:shadow-sm'
          : 'bg-white/70 dark:bg-[#171A21]/60 border-slate-200 dark:border-white/10 opacity-65'
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div className="w-12 h-12 shrink-0 flex items-center justify-center rounded-lg bg-slate-50 dark:bg-[#0F1115] border border-slate-200/80 dark:border-white/10 p-2">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={displayName}
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = fallbackSrc;
              }}
            />
          ) : (
            <Wrench size={20} className="text-slate-400" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-semibold text-[14px] leading-snug text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
            {displayName}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {durationLabel}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-white/[0.06]">
        <span className="font-semibold text-base tabular-nums text-slate-900 dark:text-white">
          {priceText}
        </span>

        {available ? (
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold group-hover:bg-emerald-600 dark:group-hover:bg-emerald-400 group-hover:text-white dark:group-hover:text-slate-950 transition-colors whitespace-nowrap shrink-0">
            {isAr ? 'اطلب' : 'Order'}
          </span>
        ) : (
          <span className="text-xs font-medium text-rose-500">
            {isAr ? 'غير متوفر' : 'Unavailable'}
          </span>
        )}
      </div>
    </button>
  );
};

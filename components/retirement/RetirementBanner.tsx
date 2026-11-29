'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import DownloadMyData from '@/components/retirement/DownloadMyData';
import { BANNER_HIDDEN_COOKIE, EXPORT_PATH } from '@/lib/retirement';

/**
 * Markets (Beta) closing notice — top of the content area on every page until
 * MARKETS_CLOSES_AT (the (root) layout stops rendering it after that). In the
 * normal flow, so it never covers controls. Closing it only lasts for the
 * browser session: a session cookie the layout reads, so later page loads
 * don't render it at all (no flash / layout shift).
 */
export default function RetirementBanner({
    dateLabel,
    timeLabel,
    signedIn,
    signInUrl,
}: {
    dateLabel: string;
    timeLabel: string;
    signedIn: boolean;
    signInUrl: string;
}) {
    const [open, setOpen] = useState(true);
    if (!open) return null;

    function hide() {
        // No Max-Age / Expires → gone when the browser session ends.
        document.cookie = `${BANNER_HIDDEN_COOKIE}=1; Path=/; SameSite=Lax`;
        setOpen(false);
    }

    return (
        <section
            role="region"
            aria-label="Markets is closing"
            className="relative mb-6 rounded-lg border border-teal-400/40 bg-teal-400/10 px-4 py-3 pr-11 text-sm leading-relaxed text-gray-300 md:pl-5"
        >
            <p>
                <strong className="font-semibold text-gray-100">Markets (Beta) is closing</strong> on{' '}
                <strong className="font-semibold text-gray-100">
                    {dateLabel} at {timeLabel}
                </strong>
                . Please download your data — watchlists, alerts, your dashboard layout and saved Portfolio Lab
                baskets — before then. Thank you for using Markets and for all the interest you have shown.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                {signedIn ? (
                    <>
                        <DownloadMyData className="inline-flex min-h-9 items-center rounded-md bg-teal-400 px-3 py-1.5 text-sm font-semibold text-gray-900 hover:bg-teal-500">
                            Download my data
                        </DownloadMyData>
                        <span className="text-xs text-gray-500">
                            CSV:{' '}
                            <a href={`${EXPORT_PATH}?format=watchlist-csv`} download className="underline hover:text-gray-300">
                                watchlists
                            </a>{' '}
                            ·{' '}
                            <a href={`${EXPORT_PATH}?format=alerts-csv`} download className="underline hover:text-gray-300">
                                alerts
                            </a>
                        </span>
                    </>
                ) : (
                    <a href={signInUrl} className="font-semibold text-teal-400 underline hover:text-teal-500">
                        Sign in to download your data
                    </a>
                )}
            </div>
            <button
                type="button"
                onClick={hide}
                aria-label="Hide this notice for this session"
                className="absolute right-1.5 top-1.5 inline-flex h-9 w-9 items-center justify-center rounded-md text-gray-500 hover:bg-gray-800/60 hover:text-gray-200"
            >
                <X size={16} />
            </button>
        </section>
    );
}

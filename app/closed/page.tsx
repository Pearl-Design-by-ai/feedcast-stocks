import type { Metadata } from 'next';
import { FeedcastLogo } from '@/components/FeedcastLogo';
import DownloadMyData from '@/components/retirement/DownloadMyData';
import { getCurrentUser } from '@/lib/supabase/server';
import { SIGN_IN_URL } from '@/lib/constants';
import {
    closedOnLabel,
    EXPORT_PATH,
    exportUntilLabel,
    FEEDCAST_HOME_URL,
    isExportWindowOpen,
    marketsNow,
} from '@/lib/retirement';

/**
 * "Markets has closed" — what everyone but the owner sees after
 * MARKETS_CLOSES_AT (middleware.ts rewrites every page here). Lives outside
 * the (root) group, so none of the app shell renders.
 */

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: { absolute: 'FeedCast Markets has closed' },
    description: 'FeedCast Markets (Beta) has closed. Thank you for your interest.',
    robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
    alternates: { canonical: null },
};

export default async function ClosedPage() {
    const user = await getCurrentUser().catch(() => null);
    const exportOpen = isExportWindowOpen(marketsNow());

    return (
        <main className="flex min-h-screen items-center justify-center bg-gray-950 px-5 py-16 text-gray-400">
            <div className="w-full max-w-lg text-center">
                <div className="mb-8 flex justify-center">
                    <FeedcastLogo size={40} className="text-teal-400" />
                </div>
                <h1 className="text-2xl font-semibold text-gray-100 md:text-3xl">Markets has closed</h1>
                <p className="mt-4 leading-relaxed">
                    FeedCast Markets (Beta) closed on {closedOnLabel()}. Thank you for using Markets and for all the
                    interest you have shown.
                </p>

                {exportOpen && user && (
                    <div className="mt-8 rounded-lg border border-gray-800 p-5">
                        <p className="text-sm">
                            You can still download your watchlists, alerts and saved layouts until{' '}
                            {exportUntilLabel()}.
                        </p>
                        <DownloadMyData className="mt-4 inline-flex min-h-10 items-center rounded-md bg-teal-400 px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-teal-500">
                            Download my data
                        </DownloadMyData>
                        <p className="mt-3 text-xs text-gray-500">
                            CSV:{' '}
                            <a href={`${EXPORT_PATH}?format=watchlist-csv`} download className="underline hover:text-gray-300">
                                watchlists
                            </a>{' '}
                            ·{' '}
                            <a href={`${EXPORT_PATH}?format=alerts-csv`} download className="underline hover:text-gray-300">
                                alerts
                            </a>
                        </p>
                    </div>
                )}
                {exportOpen && !user && (
                    <p className="mt-6 text-sm">
                        Had an account?{' '}
                        <a href={SIGN_IN_URL} className="text-teal-400 underline hover:text-teal-500">
                            Sign in to download your data
                        </a>{' '}
                        until {exportUntilLabel()}.
                    </p>
                )}

                <a
                    href={FEEDCAST_HOME_URL}
                    className="mt-10 inline-block font-medium text-teal-400 underline hover:text-teal-500"
                >
                    Go to FeedCast →
                </a>
            </div>
        </main>
    );
}

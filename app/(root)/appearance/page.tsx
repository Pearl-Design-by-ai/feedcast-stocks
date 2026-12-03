import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import AppearanceSettings from '@/components/appearance/AppearanceSettings';
import { themeFromMain, type ThemeMode } from '@/lib/appearance';

export const metadata: Metadata = {
    title: 'Appearance',
    description:
        'Choose the paper edition — Day, Night or Auto — for FeedCast Markets.',
};

export default async function AppearancePage() {
    const supabase = await getSupabaseServerClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) redirect('https://www.feedcast.news/?signin=stocks');

    const { data } = await supabase
        .from('user_preferences')
        .select('reading_preferences')
        .eq('id', user.id)
        .maybeSingle();
    // The shared `theme` key the main app writes (see lib/appearance.ts), so
    // the edition picked on www.feedcast.news pre-fills here and vice versa.
    const prefs = (data?.reading_preferences as { theme?: string } | null) ?? {};
    const initialTheme: ThemeMode = themeFromMain(prefs.theme);

    return (
        <div className="flex min-h-screen w-full flex-col gap-6 p-4 md:p-8">
            <header className="flex flex-col gap-1">
                <h1 className="text-3xl font-bold text-gray-100">Appearance</h1>
                <p className="max-w-3xl text-sm text-gray-400">
                    Pick the Day or Night paper, or follow your device. The choice saves to your
                    Feedcast profile, so it follows you across devices and stays in sync with
                    www.feedcast.news.
                </p>
            </header>

            <AppearanceSettings initialTheme={initialTheme} />
        </div>
    );
}

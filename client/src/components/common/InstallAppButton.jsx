import React, { useState } from 'react';
import { Download, Smartphone, Monitor, Check, X, Share } from 'lucide-react';
import usePwaInstall from '../../hooks/usePwaInstall';

/**
 * Shared responsive install guide modal for Mobile (Android/iOS) and Desktop (Chrome/Edge PWA).
 */
const InstallGuideModal = ({ target = 'mobile', isIOS = false, onClose }) => {
  const isDesktopTarget = target === 'desktop';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 flex-shrink-0">
              {isDesktopTarget ? <Monitor className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h4 className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                {isDesktopTarget
                  ? 'Install Desktop App'
                  : isIOS
                    ? 'Install on iPhone / iPad'
                    : 'Install Mobile App'}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                NaveedPOS Supermart &amp; Cash &amp; Carry
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          {isDesktopTarget ? (
            <>
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-[11px] flex-shrink-0 mt-0.5">
                  1
                </span>
                <p>
                  Look at the right side of your browser address bar and click the{' '}
                  <strong className="text-slate-900 dark:text-white">&quot;Install&quot; / &quot;Open in app&quot;</strong> icon.
                </p>
              </div>
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-[11px] flex-shrink-0 mt-0.5">
                  2
                </span>
                <p>
                  Or open browser menu (<strong className="text-slate-900 dark:text-white">⋮</strong>) &rarr;{' '}
                  <strong className="text-slate-900 dark:text-white">Save and share &rarr; Install NaveedPOS</strong>.
                </p>
              </div>
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-[11px] flex-shrink-0 mt-0.5">
                  3
                </span>
                <p>Runs as a dedicated Windows/Mac desktop window with offline billing &amp; thermal print!</p>
              </div>
            </>
          ) : isIOS ? (
            <>
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-[11px] flex-shrink-0 mt-0.5">
                  1
                </span>
                <p>
                  Tap the{' '}
                  <strong className="text-slate-900 dark:text-white inline-flex items-center gap-1">
                    <Share className="w-3.5 h-3.5" /> Share
                  </strong>{' '}
                  icon in your Safari bottom bar.
                </p>
              </div>
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-[11px] flex-shrink-0 mt-0.5">
                  2
                </span>
                <p>
                  Scroll down and tap <strong className="text-slate-900 dark:text-white">&quot;Add to Home Screen&quot;</strong>.
                </p>
              </div>
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-[11px] flex-shrink-0 mt-0.5">
                  3
                </span>
                <p>Open from your home screen for full-screen standalone POS billing!</p>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-[11px] flex-shrink-0 mt-0.5">
                  1
                </span>
                <p>
                  Open this site in <strong className="text-slate-900 dark:text-white">Google Chrome</strong> on your Android phone.
                </p>
              </div>
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-[11px] flex-shrink-0 mt-0.5">
                  2
                </span>
                <p>
                  Tap the top-right menu (<strong className="text-slate-900 dark:text-white">⋮</strong>) and tap{' '}
                  <strong className="text-slate-900 dark:text-white">&quot;Install app&quot;</strong> or{' '}
                  <strong className="text-slate-900 dark:text-white">&quot;Add to Home screen&quot;</strong>.
                </p>
              </div>
              <div className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black text-[11px] flex-shrink-0 mt-0.5">
                  3
                </span>
                <p>Launch NaveedPOS directly from your mobile home screen with offline sync!</p>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white transition"
        >
          Got It
        </button>
      </div>
    </div>
  );
};

/**
 * Dual Header Quick-Install Buttons for Landing Page (Mobile App + Desktop App).
 */
export const HeaderInstallButtons = ({ layout = 'header', onAfterClick }) => {
  const { isInstallable, isStandalone, isIOS, promptInstall } = usePwaInstall();
  const [guideTarget, setGuideTarget] = useState(null);
  const [installedNotice, setInstalledNotice] = useState(false);

  if (isStandalone) return null;

  const triggerInstall = async (target) => {
    if (onAfterClick) onAfterClick();
    if (isInstallable && !isIOS) {
      const accepted = await promptInstall();
      if (accepted) {
        setInstalledNotice(true);
        setTimeout(() => setInstalledNotice(false), 3500);
        return;
      }
    }
    setGuideTarget(target);
  };

  if (installedNotice) {
    return (
      <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
        <Check className="w-3.5 h-3.5" />
        <span>App Installed!</span>
      </div>
    );
  }

  if (layout === 'drawer') {
    return (
      <>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => triggerInstall('mobile')}
            className="px-3 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 min-h-[42px] active:scale-95"
          >
            <Smartphone className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Mobile App</span>
          </button>
          <button
            type="button"
            onClick={() => triggerInstall('desktop')}
            className="px-3 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center gap-1.5 min-h-[42px] active:scale-95"
          >
            <Monitor className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Desktop App</span>
          </button>
        </div>
        {guideTarget && (
          <InstallGuideModal
            target={guideTarget}
            isIOS={isIOS}
            onClose={() => setGuideTarget(null)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={() => triggerInstall('mobile')}
          className="h-9 px-2 sm:px-2.5 rounded-xl text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition flex items-center gap-1 whitespace-nowrap active:scale-95"
          title="Install NaveedPOS Mobile App (Android / iOS)"
        >
          <Smartphone className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="hidden md:inline">Mobile App</span>
        </button>

        <button
          type="button"
          onClick={() => triggerInstall('desktop')}
          className="hidden sm:inline-flex h-9 px-2 sm:px-2.5 rounded-xl text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition items-center gap-1 whitespace-nowrap active:scale-95"
          title="Install NaveedPOS Desktop App (Windows / Mac)"
        >
          <Monitor className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="hidden md:inline">Desktop App</span>
        </button>
      </div>

      {guideTarget && (
        <InstallGuideModal
          target={guideTarget}
          isIOS={isIOS}
          onClose={() => setGuideTarget(null)}
        />
      )}
    </>
  );
};

const InstallAppButton = ({ className = '', variant = 'pill' }) => {
  const { isInstallable, isStandalone, isIOS, promptInstall } = usePwaInstall();
  const [guideTarget, setGuideTarget] = useState(null);
  const [installSuccess, setInstallSuccess] = useState(false);

  if (isStandalone) return null;

  const handleInstallClick = async () => {
    if (isIOS) {
      setGuideTarget('mobile');
      return;
    }
    if (isInstallable) {
      const accepted = await promptInstall();
      if (accepted) {
        setInstallSuccess(true);
        setTimeout(() => setInstallSuccess(false), 4000);
        return;
      }
    }
    const isMobileDevice =
      typeof window !== 'undefined' && window.innerWidth < 768;
    setGuideTarget(isMobileDevice ? 'mobile' : 'desktop');
  };

  return (
    <>
      {installSuccess ? (
        <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 animate-fadeIn">
          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>App Installed!</span>
        </div>
      ) : variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600/10 via-teal-600/10 to-indigo-600/10 hover:from-emerald-600/20 hover:to-indigo-600/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 transition-all active:scale-95 ${className}`}
          title="Install NaveedPOS on this device for offline counter use"
        >
          <div className="flex items-center space-x-2">
            <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Install Desktop / Mobile App</span>
          </div>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 uppercase font-black tracking-wider">
            PWA
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleInstallClick}
          className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-sm shadow-emerald-600/20 active:scale-95 transition-all flex items-center space-x-1.5 whitespace-nowrap ${className}`}
          title="Install NaveedPOS App (Desktop / Mobile)"
        >
          <Download className="w-3.5 h-3.5 text-white flex-shrink-0" />
          <span className="hidden sm:inline">Install App</span>
          <span className="sm:hidden">App</span>
        </button>
      )}

      {guideTarget && (
        <InstallGuideModal
          target={guideTarget}
          isIOS={isIOS}
          onClose={() => setGuideTarget(null)}
        />
      )}
    </>
  );
};

export default InstallAppButton;

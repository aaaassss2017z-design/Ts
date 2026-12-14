/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { AddGameModal } from './components/AddGameModal';
import { AndroidExportModal } from './components/AndroidExportModal';
import { BoostLaunchModal } from './components/BoostLaunchModal';
import { BottomNav } from './components/BottomNav';
import { DeviceInspector } from './components/DeviceInspector';
import { GameSettingsModal } from './components/GameSettingsModal';
import { GamesHub } from './components/GamesHub';
import { NetOptimizeModal } from './components/NetOptimizeModal';
import { NetworkOptimizer } from './components/NetworkOptimizer';
import { OfflineIndicator } from './components/PWAControls';
import { PerformanceLab } from './components/PerformanceLab';
import { TopBar } from './components/TopBar';
import { DEFAULT_USER_GAMES } from './data/gameCatalog';
import { useActiveNetStabilizer } from './hooks/useActiveNetStabilizer';
import { useDeviceTelemetry } from './hooks/useDeviceTelemetry';
import { CatalogGameTemplate, GameOptimizationConfig, GameProfile, TabKey } from './types';

const GAMES_STORAGE_KEY = 'turboplay_user_games_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('games');
  const [games, setGames] = useState<GameProfile[]>(() => {
    try {
      const saved = localStorage.getItem(GAMES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as GameProfile[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((g) => {
            if (!g.artworkUrl && g.id === 'free-fire') {
              return { ...g, artworkUrl: DEFAULT_USER_GAMES[0].artworkUrl };
            }
            return g;
          });
        }
      }
    } catch {
      // Fallback to default Free Fire profile
    }
    return DEFAULT_USER_GAMES;
  });

  const [showAddModal, setShowAddModal] = useState(false);
  const [showNetOptimize, setShowNetOptimize] = useState(false);
  const [showAndroidExport, setShowAndroidExport] = useState(false);
  const [editingGame, setEditingGame] = useState<GameProfile | null>(null);
  const [boostingGame, setBoostingGame] = useState<GameProfile | null>(null);

  const { telemetry, refreshDiagnostics } = useDeviceTelemetry();
  const {
    isStabilizerOn,
    livePingMs,
    heartbeatCount,
    isOptimizing,
    optimizeStage,
    lastReport,
    startStabilizer,
    stopStabilizer,
    runDeepOptimization,
  } = useActiveNetStabilizer(telemetry);

  useEffect(() => {
    try {
      localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(games));
    } catch {
      // Ignore storage quota errors
    }
  }, [games]);

  const handleOpenAndRunNetOptimize = () => {
    setShowNetOptimize(true);
    if (!lastReport && !isOptimizing) {
      runDeepOptimization();
    }
  };

  const handleToggleStabilizer = () => {
    if (isStabilizerOn) {
      stopStabilizer();
    } else {
      startStabilizer();
    }
  };

  const handleAddCatalogGame = (template: CatalogGameTemplate) => {
    setGames((prev) => {
      if (prev.some((g) => g.id === template.id)) return prev;
      const next: GameProfile = {
        id: template.id,
        name: template.name,
        arabicName: template.arabicName,
        category: template.category,
        packageName: template.packageName,
        deepLinkScheme: template.deepLinkScheme,
        accentColor: template.accentColor,
        iconKey: template.iconKey,
        artworkUrl: template.artworkUrl,
        addedAt: Date.now(),
        config: {
          targetFps: template.recommendedFps,
          prioritizeNetwork: true,
          clearCacheOnLaunch: true,
          keepScreenAwake: true,
          preferredDnsId: 'cloudflare',
        },
      };
      return [next, ...prev];
    });
  };

  const handleAddCustomGame = (data: {
    name: string;
    category: string;
    packageName: string;
    deepLinkScheme: string;
    artworkUrl?: string;
  }) => {
    const customId = `custom-${Date.now()}`;
    const newGame: GameProfile = {
      id: customId,
      name: data.name,
      arabicName: data.name,
      category: data.category,
      packageName: data.packageName,
      deepLinkScheme: data.deepLinkScheme || undefined,
      accentColor: '#F97316',
      iconKey: 'gamepad',
      artworkUrl: data.artworkUrl,
      isCustom: true,
      addedAt: Date.now(),
      config: {
        targetFps: 'balanced_90',
        prioritizeNetwork: true,
        clearCacheOnLaunch: true,
        keepScreenAwake: true,
        preferredDnsId: 'cloudflare',
      },
    };
    setGames((prev) => [newGame, ...prev]);
  };

  const handleSaveGameConfig = (
    gameId: string,
    config: GameOptimizationConfig,
    packageName: string
  ) => {
    setGames((prev) =>
      prev.map((g) => (g.id === gameId ? { ...g, config, packageName } : g))
    );
  };

  const handleDeleteGame = (gameId: string) => {
    setGames((prev) => prev.filter((g) => g.id !== gameId));
  };

  const handleBoostComplete = useCallback((gameId: string, measuredPingMs: number) => {
    setGames((prev) =>
      prev.map((g) =>
        g.id === gameId
          ? {
              ...g,
              lastBoostedAt: Date.now(),
              lastPingMs: measuredPingMs > 0 ? measuredPingMs : g.lastPingMs,
            }
          : g
      )
    );
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#090C12] text-slate-100 flex flex-col">
        <TopBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenAddGame={() => setShowAddModal(true)}
        />

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 pt-6 pb-24 md:pb-12">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'games' && (
              <GamesHub
                games={games}
                telemetry={telemetry}
                isStabilizerOn={isStabilizerOn}
                livePingMs={livePingMs}
                heartbeatCount={heartbeatCount}
                onBoostGame={(g) => setBoostingGame(g)}
                onEditGame={(g) => setEditingGame(g)}
                onOpenAddGame={() => setShowAddModal(true)}
                onOptimizeNet={handleOpenAndRunNetOptimize}
                onToggleStabilizer={handleToggleStabilizer}
                onGoToNetwork={() => setActiveTab('network')}
                onOpenAndroidExport={() => setShowAndroidExport(true)}
              />
            )}

            {activeTab === 'network' && (
              <NetworkOptimizer
                telemetry={telemetry}
                onOptimizeNet={handleOpenAndRunNetOptimize}
              />
            )}

            {activeTab === 'device' && (
              <DeviceInspector telemetry={telemetry} onRefresh={refreshDiagnostics} />
            )}

            {activeTab === 'lab' && <PerformanceLab />}
          </motion.div>
        </main>

        <footer className="hidden md:block border-t border-white/8 py-5 text-center text-xs text-slate-500">
          TS لتحسين النت — فحص الشبكة والـ DNS وتهيئة الألعاب على الهاتف
        </footer>

        <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
        <OfflineIndicator />

        <AddGameModal
          isOpen={showAddModal}
          existingGameIds={games.map((g) => g.id)}
          existingPackages={games.map((g) => g.packageName)}
          onClose={() => setShowAddModal(false)}
          onAddCatalogGame={handleAddCatalogGame}
          onAddCustomGame={handleAddCustomGame}
        />

        <GameSettingsModal
          key={editingGame?.id || 'none'}
          game={editingGame}
          onClose={() => setEditingGame(null)}
          onSave={handleSaveGameConfig}
          onDelete={handleDeleteGame}
        />

        <BoostLaunchModal
          game={boostingGame}
          telemetry={telemetry}
          onClose={() => setBoostingGame(null)}
          onBoostComplete={handleBoostComplete}
        />

        <NetOptimizeModal
          isOpen={showNetOptimize}
          telemetry={telemetry}
          isOptimizing={isOptimizing}
          optimizeStage={optimizeStage}
          report={lastReport}
          isStabilizerOn={isStabilizerOn}
          livePingMs={livePingMs}
          heartbeatCount={heartbeatCount}
          onRerunOptimize={() => runDeepOptimization()}
          onToggleStabilizer={handleToggleStabilizer}
          onClose={() => setShowNetOptimize(false)}
        />

        <AndroidExportModal
          isOpen={showAndroidExport}
          onClose={() => setShowAndroidExport(false)}
        />
      </div>
    </MotionConfig>
  );
}

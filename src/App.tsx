// Aplicación principal: Ganadería — Gestión y Seguimiento Bovino

import { useEffect, useState } from 'react';
import type {
  ActiveTab,
  GanaderiaId,
  GanadoFilters,
  RegistrosFilters,
} from './types/domain';
import {
  DEFAULT_GANADO_FILTERS,
  DEFAULT_REGISTROS_FILTERS,
} from './types/domain';
import { AppShell } from './components/AppShell';
import { GanaderiaSelectorScreen } from './components/GanaderiaSelectorScreen';
import { SyncDrawerModal } from './components/SyncDrawerModal';
import { useGanaderiaView, useSyncStatus } from './hooks/useGanaderiaData';
import { ensureSwRegistered } from './hooks/usePWAInstall';
import { AjustesView } from './modules/AjustesView';
import { AnimalDetailView } from './modules/AnimalDetailView';
import { AnimalFormModal } from './modules/AnimalFormModal';
import { ExcelImportModal } from './modules/ExcelImportModal';
import { GanadoListView } from './modules/GanadoListView';
import { InicioView } from './modules/InicioView';
import { QuickWeighingModal } from './modules/QuickWeighingModal';
import { RegistrosView } from './modules/RegistrosView';
import { ReportesView } from './modules/ReportesView';
import { getSelectedGanaderiaId, saveSelectedGanaderiaId } from './services/localDb';
import { preloadAppData } from './services/preloader';

export default function App() {
  const [ganaderiaId, setGanaderiaId] = useState<GanaderiaId | null>(null);
  const [hydratedSelection, setHydratedSelection] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('inicio');
  const [animalHistory, setAnimalHistory] = useState<string[]>([]);
  const [ganadoFilters, setGanadoFilters] = useState<GanadoFilters>(DEFAULT_GANADO_FILTERS);
  const [registrosFilters, setRegistrosFilters] = useState<RegistrosFilters>(
    DEFAULT_REGISTROS_FILTERS
  );

  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [newAnimalModalOpen, setNewAnimalModalOpen] = useState(false);
  const [quickWeighingOpen, setQuickWeighingOpen] = useState(false);
  const [excelImportOpen, setExcelImportOpen] = useState(false);

  const syncStatus = useSyncStatus();
  const { data: view, isLoading } = useGanaderiaView(ganaderiaId);

  // Al iniciar: registrar Service Worker, hidratar IndexedDB y comenzar comprobación/sincronización sin bloquear UI
  useEffect(() => {
    ensureSwRegistered();
    void preloadAppData();
    void getSelectedGanaderiaId().finally(() => {
      // Según especificación §2: al ingresar mostrar pantalla de selección de ganadería
      setHydratedSelection(true);
    });
  }, []);

  const handleSelectGanaderia = (nextId: GanaderiaId) => {
    setGanaderiaId(nextId);
    setAnimalHistory([]);
    setGanadoFilters(DEFAULT_GANADO_FILTERS);
    setRegistrosFilters(DEFAULT_REGISTROS_FILTERS);
    void saveSelectedGanaderiaId(nextId);
  };

  const handleChangeTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setAnimalHistory([]);
  };

  const handleOpenAnimal = (animalId: string) => {
    setAnimalHistory((prev) => {
      if (prev[prev.length - 1] === animalId) return prev;
      return [...prev, animalId];
    });
  };

  const handleBackFromAnimal = () => {
    setAnimalHistory((prev) => prev.slice(0, -1));
  };

  const handleNavigateGanadoWithFilters = (partial: Partial<GanadoFilters>) => {
    setGanadoFilters({ ...DEFAULT_GANADO_FILTERS, ...partial });
    setAnimalHistory([]);
    setActiveTab('ganado');
  };

  const handleNavigateRegistrosWithFilters = (partial: Partial<RegistrosFilters>) => {
    setRegistrosFilters({ ...DEFAULT_REGISTROS_FILTERS, ...partial });
    setAnimalHistory([]);
    setActiveTab('registros');
  };

  const selectedAnimalId =
    animalHistory.length > 0 ? animalHistory[animalHistory.length - 1] : null;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab, selectedAnimalId, ganaderiaId]);

  if (!hydratedSelection) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center text-sm font-semibold text-[#1F7A38]">
        Cargando datos locales…
      </div>
    );
  }

  if (!ganaderiaId) {
    return (
      <>
        <GanaderiaSelectorScreen
          onSelect={handleSelectGanaderia}
          syncStatus={syncStatus}
          onOpenSync={() => setSyncModalOpen(true)}
        />
        <SyncDrawerModal
          open={syncModalOpen}
          onClose={() => setSyncModalOpen(false)}
          status={syncStatus}
        />
      </>
    );
  }

  const selectedAnimal =
    selectedAnimalId && view
      ? view.ganado.find((a) => a.id === selectedAnimalId && !a.eliminado)
      : null;

  return (
    <>
      <AppShell
        ganaderiaId={ganaderiaId}
        onChangeGanaderia={handleSelectGanaderia}
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        syncStatus={syncStatus}
        onOpenSyncModal={() => setSyncModalOpen(true)}
        sectionTitle={selectedAnimal ? `Animal #${selectedAnimal.caravana}` : undefined}
      >
        {selectedAnimalId && view ? (
          <AnimalDetailView
            animalId={selectedAnimalId}
            view={view}
            onBack={handleBackFromAnimal}
            onSelectAnimal={handleOpenAnimal}
          />
        ) : (
          <>
            {activeTab === 'inicio' && (
              <InicioView
                view={view}
                isLoading={isLoading}
                onOpenNewAnimal={() => setNewAnimalModalOpen(true)}
                onOpenQuickWeighing={() => setQuickWeighingOpen(true)}
                onNavigateGanado={handleNavigateGanadoWithFilters}
                onNavigateRegistros={handleNavigateRegistrosWithFilters}
              />
            )}

            {activeTab === 'ganado' && (
              <GanadoListView
                view={view}
                isLoading={isLoading}
                filters={ganadoFilters}
                onChangeFilters={setGanadoFilters}
                onSelectAnimal={handleOpenAnimal}
                onOpenNewAnimal={() => setNewAnimalModalOpen(true)}
              />
            )}

            {activeTab === 'registros' && (
              <RegistrosView
                view={view}
                isLoading={isLoading}
                filters={registrosFilters}
                onChangeFilters={setRegistrosFilters}
                onSelectAnimal={handleOpenAnimal}
              />
            )}

            {activeTab === 'reportes' && (
              <ReportesView view={view} onSelectAnimal={handleOpenAnimal} />
            )}

            {activeTab === 'ajustes' && (
              <AjustesView
                ganaderiaId={ganaderiaId}
                view={view}
                syncStatus={syncStatus}
                onChangeGanaderia={handleSelectGanaderia}
                onOpenSyncModal={() => setSyncModalOpen(true)}
                onOpenExcelImport={() => setExcelImportOpen(true)}
              />
            )}
          </>
        )}
      </AppShell>

      {/* Modales globales */}
      {newAnimalModalOpen && (
        <AnimalFormModal
          open={newAnimalModalOpen}
          ganaderiaId={ganaderiaId}
          herd={view?.ganado ?? []}
          onClose={() => setNewAnimalModalOpen(false)}
          onSaved={(newId) => handleOpenAnimal(newId)}
        />
      )}

      {quickWeighingOpen && (
        <QuickWeighingModal
          open={quickWeighingOpen}
          view={view}
          onClose={() => setQuickWeighingOpen(false)}
        />
      )}

      <SyncDrawerModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        status={syncStatus}
      />

      {excelImportOpen && (
        <ExcelImportModal
          open={excelImportOpen}
          view={view}
          syncStatus={syncStatus}
          onClose={() => setExcelImportOpen(false)}
        />
      )}
    </>
  );
}

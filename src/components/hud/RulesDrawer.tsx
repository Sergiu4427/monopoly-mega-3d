import { useState } from 'react';
import { BookOpen, X } from 'lucide-react';

interface RulesDrawerProps {
  open: boolean;
  onClose: () => void;
}

type RulesTab = 'mega' | 'classic' | 'faq';

export function RulesDrawer({ open, onClose }: RulesDrawerProps) {
  const [tab, setTab] = useState<RulesTab>('mega');
  if (!open) return null;

  return (
    <aside
      id="rules-drawer"
      className="safe-top safe-right fixed z-40 flex max-h-[calc(100vh-1rem)] w-[332px] flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-cream/95 shadow-card backdrop-blur-md"
    >
      <div className="flex items-center justify-between bg-studio-emerald px-3.5 py-2.5 text-white">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
          <BookOpen className="h-4 w-4" />
          Regulament Oficial
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
          aria-label="Închide regulament"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 border-b border-studio-border bg-white/70 p-1.5">
        {(
          [
            ['mega', 'Mega'],
            ['classic', 'Clasic'],
            ['faq', 'FAQ'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
              tab === id ? 'bg-studio-emerald text-white' : 'text-studio-muted hover:text-studio-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-[11px] leading-relaxed text-studio-ink">
        {tab === 'mega' && (
          <>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-emerald">Tabla de 52 de spații</h4>
              <p className="mt-1 text-studio-muted">
                Monopoly Mega adaugă câte o proprietate în fiecare grup de culoare (3 pe Maro/Albastru închis, 4 pe celelalte 6 grupe), 4 Aeroporturi și 3 Utilități. Bani de start: <strong>M2.500</strong>.
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-emerald">Zarul de viteză Mega</h4>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-studio-muted">
                <li><strong>1, 2, 3:</strong> se adaugă la suma celor 2 zaruri standard.</li>
                <li><strong>Mr. Monopoly:</strong> rezolvi spațiul inițial, apoi sari la următoarea proprietate liberă (sau cu chirie, dacă toate sunt ocupate).</li>
                <li><strong>Autobuz:</strong> rezolvi spațiul inițial, primești un Bilet de Autobuz și mergi la următorul Șansă / Cufăr.</li>
                <li><strong>Triplă (ex. 2-2-2):</strong> sari pe orice spațiu de pe tablă și mai arunci o dată.</li>
              </ul>
            </div>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-emerald">Majoritate, Hotel, Zgârie-nori & Depozit</h4>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-studio-muted">
                <li><strong>Majoritate</strong> (2/3 sau 3/4): chirie <strong>2×</strong> pe teren gol + poți construi case și hoteluri.</li>
                <li><strong>Monopol complet</strong> (3/3 sau 4/4): chirie <strong>3×</strong> pe teren gol + poți construi <strong>Zgârie-nori</strong> (după ce ai hotel pe tot grupul).</li>
                <li><strong>Depozit (M100):</strong> pe orice Aeroport, dublează chiria.</li>
              </ul>
            </div>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-emerald">Bilete de Autobuz (16 cărți)</h4>
              <p className="mt-1 text-studio-muted">
                3 bilete speciale expiră toate celelalte bilete nefolosite din joc. Când folosești un bilet, poți merge înainte pe orice spațiu al laturii curente (inclusiv colțul de capăt).
              </p>
            </div>
          </>
        )}

        {tab === 'classic' && (
          <>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-emerald">START & Duble</h4>
              <p className="mt-1 text-studio-muted">
                Primești <strong>M200</strong> de fiecare dată când treci sau oprești pe START în sens normal. Dubla îți dă o nouă aruncare; 3 duble la rând te trimit direct la Închisoare.
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-emerald">Închisoare</h4>
              <p className="mt-1 text-studio-muted">
                Arunci <strong>doar cele 2 zaruri standard</strong> pentru dublă, plătești <strong>M50</strong> sau folosești cartonașul Ieșire Gratis. După 3 ratări, plătești obligatoriu M50 și avansezi.
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-emerald">Ipotecă & Construire Uniformă</h4>
              <p className="mt-1 text-studio-muted">
                Clădirile se construiesc și se vând uniform în cadrul culorii (vânzarea rambursează 50%). Răscumpărarea de sub ipotecă costă valoarea ipotecii + 10%.
              </p>
            </div>
          </>
        )}

        {tab === 'faq' && (
          <>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-ink">Real: Se licitează o proprietate refuzată?</h4>
              <p className="mt-1 text-studio-muted">
                <strong>DA.</strong> Dacă jucătorul nu cumpără proprietatea la prețul de listă, aceasta intră imediat în licitație live (10s) pentru toți jucătorii activi.
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-ink">Fals: Potul Parcării Gratuite e obligatoriu?</h4>
              <p className="mt-1 text-studio-muted">
                <strong>NU.</strong> Oficial este doar un popas gratuit; potul din taxe este o regulă opțională activabilă la crearea camerei.
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-ink">Ce se întâmplă pe Utilități cu Bilet Autobuz?</h4>
              <p className="mt-1 text-studio-muted">
                Arunci din nou zarurile (inclusiv zarul de viteză, unde simbolurile contează ca <code>0</code>) și plătești 4×, 10× sau 20× suma.
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-white p-2.5">
              <h4 className="font-extrabold text-studio-ink">Pot face schimb cu proprietăți care au case?</h4>
              <p className="mt-1 text-studio-muted">
                <strong>NU.</strong> Întâi vinzi toate clădirile de pe grupă (sau depozitul de pe aeroport), apoi proprietatea devine eligibilă pentru schimb.
              </p>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

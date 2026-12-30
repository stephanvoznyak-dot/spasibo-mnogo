import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { APP_PRODUCT, APP_VERSION, AUTHOR, CHANNEL, REPO } from "@/version";
import { DownloadButtons } from "./downloads";
import { useApp } from "./store";
import { Panel } from "./screens-helpers";
import { useT } from "./screens-hooks";

export function SettingsScreen() {
  const tr = useT();
  const settings = useApp((s) => s.settings);
  const setLang = useApp((s) => s.setLang);
  const setTheme = useApp((s) => s.setTheme);
  const setAutoClear = useApp((s) => s.setAutoClear);
  const setScreen = useApp((s) => s.setScreen);
  const exportJson = useApp((s) => s.exportJson);
  const importJson = useApp((s) => s.importJson);
  const revealSeed = useApp((s) => s.revealSeed);
  const wipe = useApp((s) => s.wipe);
  const identity = useApp((s) => s.identity);
  const setPin = useApp((s) => s.setPin);
  const unlockWithPin = useApp((s) => s.unlockWithPin);
  const lockSession = useApp((s) => s.lockSession);
  const pinConfigured = useApp((s) => s.pinConfigured);
  const setError = useApp((s) => s.setError);

  const [pin, setPinVal] = useState("");
  const [pin2, setPin2] = useState("");
  const [pinCurrent, setPinCurrent] = useState("");
  const [hasPin, setHasPin] = useState(false);
  const [seedPin, setSeedPin] = useState("");
  const [seedText, setSeedText] = useState("");
  const [backup, setBackup] = useState("");
  const [backupNote, setBackupNote] = useState("");

  useEffect(() => {
    void pinConfigured().then(setHasPin).catch(() => setHasPin(false));
  }, [pinConfigured, identity?.locked]);

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-serif text-2xl">{tr("settings")}</h2>

      <Panel>
        <p className="text-xs uppercase text-muted">{tr("pinSection")}</p>
        <p className="mt-1 text-xs text-muted">{tr("pinHint")}</p>
        {identity?.locked ? (
          <div className="mt-3 flex flex-col gap-2">
            <Input
              type="password"
              inputMode="numeric"
              placeholder={tr("pinUnlock")}
              value={pin}
              onChange={(e) => setPinVal(e.target.value)}
            />
            <Button
              onClick={() => {
                void unlockWithPin(pin)
                  .then(() => {
                    setPinVal("");
                    setHasPin(true);
                  })
                  .catch((err: unknown) => setError(err instanceof Error ? err.message : "PIN"));
              }}
            >
              {tr("pinUnlock")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!window.confirm(tr("forgotPinConfirm"))) return;
                void wipe();
              }}
            >
              {tr("forgotPin")}
            </Button>
          </div>
        ) : hasPin ? (
          <div className="mt-3 flex flex-col gap-2">
            <Input
              type="password"
              inputMode="numeric"
              placeholder={tr("pinCurrent")}
              value={pinCurrent}
              onChange={(e) => setPinCurrent(e.target.value)}
            />
            <Input
              type="password"
              inputMode="numeric"
              placeholder={tr("pinSet")}
              value={pin}
              onChange={(e) => setPinVal(e.target.value)}
            />
            <Input
              type="password"
              inputMode="numeric"
              placeholder={tr("pinConfirm")}
              value={pin2}
              onChange={(e) => setPin2(e.target.value)}
            />
            <Button
              onClick={() => {
                if (pin !== pin2) {
                  setError(tr("pinMismatch"));
                  return;
                }
                void setPin(pin, pinCurrent)
                  .then(() => {
                    setPinVal("");
                    setPin2("");
                    setPinCurrent("");
                  })
                  .catch((err: unknown) => setError(err instanceof Error ? err.message : "PIN"));
              }}
            >
              {tr("pinChange")}
            </Button>
            <p className="text-xs text-muted">{tr("pinLoss")}</p>
            <Button
              variant="secondary"
              onClick={() => {
                void lockSession().catch((err: unknown) =>
                  setError(err instanceof Error ? err.message : "PIN"),
                );
              }}
            >
              {tr("pinLock")}
            </Button>
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            <Input
              type="password"
              inputMode="numeric"
              placeholder={tr("pinSet")}
              value={pin}
              onChange={(e) => setPinVal(e.target.value)}
            />
            <Input
              type="password"
              inputMode="numeric"
              placeholder={tr("pinConfirm")}
              value={pin2}
              onChange={(e) => setPin2(e.target.value)}
            />
            <Button
              onClick={() => {
                if (pin !== pin2) {
                  setError(tr("pinMismatch"));
                  return;
                }
                void setPin(pin)
                  .then(() => {
                    setPinVal("");
                    setPin2("");
                    setHasPin(true);
                  })
                  .catch((err: unknown) => setError(err instanceof Error ? err.message : "PIN"));
              }}
            >
              {tr("pinSet")}
            </Button>
            <p className="text-xs text-muted">{tr("pinLoss")}</p>
            {hasPin && (
              <Button
                variant="secondary"
                onClick={() => {
                  void lockSession().catch((err: unknown) =>
                    setError(err instanceof Error ? err.message : "PIN"),
                  );
                }}
              >
                {tr("pinLock")}
              </Button>
            )}
          </div>
        )}
      </Panel>

      <Panel>
        <p className="text-xs uppercase text-muted">{tr("language")}</p>
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant={settings.lang === "ru" ? "default" : "secondary"} onClick={() => void setLang("ru")}>
            RU
          </Button>
          <Button size="sm" variant={settings.lang === "en" ? "default" : "secondary"} onClick={() => void setLang("en")}>
            EN
          </Button>
        </div>
      </Panel>

      <Panel>
        <p className="text-xs uppercase text-muted">{tr("theme")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["system", "light", "dark"] as const).map((th) => (
            <Button
              key={th}
              size="sm"
              variant={settings.theme === th ? "default" : "secondary"}
              onClick={() => void setTheme(th)}
            >
              {th}
            </Button>
          ))}
        </div>
      </Panel>

      <Panel>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>{tr("autoClear")}</span>
          <input
            type="checkbox"
            checked={settings.autoClear}
            onChange={(e) => void setAutoClear(e.target.checked)}
          />
        </label>
      </Panel>

      <div className="flex flex-col gap-2">
        <Button variant="secondary" onClick={() => setScreen("contacts")}>
          {tr("contacts")}
        </Button>
        <Button variant="secondary" onClick={() => setScreen("lab")}>
          {tr("lab")}
        </Button>
        <Button variant="secondary" onClick={() => setScreen("guide")}>
          {tr("userGuide")}
        </Button>
        <Button variant="secondary" onClick={() => setScreen("tech")}>
          {tr("techGuide")}
        </Button>
      </div>

      <Panel>
        <p className="text-xs uppercase text-muted">{tr("downloads")}</p>
        <div className="mt-2">
          <DownloadButtons />
        </div>
      </Panel>

      <Panel>
        <p className="text-xs uppercase text-muted">{tr("backupTitle")}</p>
        <p className="mt-1 text-xs text-muted">{tr("backupHint")}</p>
        <textarea
          className="mt-3 min-h-28 w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-xs text-fg"
          value={backup}
          spellCheck={false}
          onChange={(e) => setBackup(e.target.value)}
        />
        {backupNote && <p className="mt-2 text-xs text-muted">{backupNote}</p>}
        <div className="mt-3 flex flex-col gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              void exportJson()
                .then((json) => {
                  setBackup(json);
                  setBackupNote(tr("exportReady"));
                })
                .catch((err: unknown) => setError(err instanceof Error ? err.message : "Экспорт"));
            }}
          >
            {tr("exportLedger")}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              if (!backup.trim()) {
                setError("Вставьте файл журнала в поле");
                return;
              }
              if (!window.confirm(tr("importReplace"))) return;
              void importJson(backup)
                .then(() => setBackupNote(tr("importOk")))
                .catch((err: unknown) => setError(err instanceof Error ? err.message : "Импорт"));
            }}
          >
            {tr("importLedger")}
          </Button>
        </div>
      </Panel>

      <div className="flex flex-col gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            if (identity?.locked && !seedPin) {
              setError(tr("pinUnlock"));
              return;
            }
            void revealSeed(seedPin)
              .then((phrase) => {
                setSeedText(phrase);
                setSeedPin("");
                window.setTimeout(() => setSeedText(""), 60_000);
              })
              .catch((err: unknown) => setError(err instanceof Error ? err.message : "PIN"));
          }}
        >
          {tr("exportSeed")}
        </Button>
        {seedText && (
          <p className="font-mono text-sm break-all">
            {seedText}
            <span className="mt-1 block text-xs text-muted">{tr("seedHide")}</span>
          </p>
        )}
        {(hasPin || identity?.locked) && (
          <Input
            type="password"
            placeholder={tr("pinUnlock")}
            value={seedPin}
            onChange={(e) => setSeedPin(e.target.value)}
          />
        )}
        <Button
          variant="destructive"
          onClick={() => {
            if (window.confirm(tr("wipeConfirm"))) void wipe();
          }}
        >
          {tr("wipe")}
        </Button>
      </div>

      <Panel>
        <p className="text-xs text-muted">
          {APP_PRODUCT} v{APP_VERSION}
        </p>
        <p className="mt-1 text-xs text-muted">
          {AUTHOR.name} · {AUTHOR.phone}
        </p>
        <a className="mt-1 block text-xs text-muted underline" href={CHANNEL.url} target="_blank" rel="noreferrer">
          {tr("channel")}
        </a>
        <a className="mt-1 block text-xs text-muted underline" href={REPO.url} target="_blank" rel="noreferrer">
          {tr("sourceRepo")}
        </a>
      </Panel>
    </div>
  );
}

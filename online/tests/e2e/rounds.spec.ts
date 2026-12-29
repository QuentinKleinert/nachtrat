import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { View } from "../../src/client";

test("Acht Handys spielen moderiert und automatisch bis zum Dorfsieg", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(360000);
  const names = [
    "Dustin",
    "Loris",
    "Jule",
    "Mara",
    "Toni",
    "Alex",
    "Kim",
    "Lea",
  ];
  const pages = await Promise.all(
    names.map(() =>
      browser.newPage({ baseURL, viewport: { width: 390, height: 844 } }),
    ),
  );
  // Ein Tischgerät an der Box erzählt für die ganze Runde.
  const table = await browser.newPage({
    baseURL,
    viewport: { width: 820, height: 1180 },
  });
  const latest = new Map<Page, View>();
  const button = (p: Page, name: string) =>
    p.getByRole("button", { name, exact: true });
  try {
    // Vorlesen abfangen, um das Gesagte prüfen zu können.
    await table.addInitScript(() => {
      const w = window as unknown as { __spoken: string[] };
      w.__spoken = [];
      speechSynthesis.speak = (u: SpeechSynthesisUtterance) => {
        w.__spoken.push(u.text);
      };
    });
    const spoken = () =>
      table.evaluate(
        () => (window as unknown as { __spoken: string[] }).__spoken,
      );
    for (const p of pages)
      p.on("response", async (response) => {
        if (response.url().includes("/api/game?room=") && response.ok())
          try {
            latest.set(p, await response.json());
          } catch {
            /* navigation */
          }
      });
    const host = pages[0];
    await host.goto("/");
    await host.getByLabel("Dein Name").fill(names[0]);
    await button(host, "Ein neues Dorf gründen").click();
    await expect(host.getByLabel("Raumcode")).toBeVisible();
    const code = await host.getByLabel("Raumcode").innerText();
    for (const [i, p] of pages.entries()) {
      if (!i) continue;
      await p.goto("/?join=" + code);
      await p.getByLabel("Dein Name").fill(names[i]);
      await button(p, "Ins Dorf eintreten").click();
      await expect(p.getByLabel("Raumcode")).toHaveText(code);
    }
    await table.goto("/?join=" + code);
    await table.getByLabel(/Als Tischgerät/).check();
    await expect(table.getByLabel("Dein Name")).toHaveValue("Tisch");
    await button(table, "Ins Dorf eintreten").click();
    await expect(table.getByLabel("Raumcode")).toHaveText(code);
    await expect(
      table.getByText(/Tischgerät · spielt nicht mit/),
    ).toBeVisible();
    expect(await spoken()).toContain("Der Erzähler ist bereit.");
    for (const moderated of [true, false]) {
      const mod = pages[1],
        actors = moderated ? pages.filter((p) => p !== mod) : pages;
      await button(host, "Runde einstellen").click();
      await host
        .getByLabel("Spielmodus")
        .selectOption(moderated ? "moderated" : "auto");
      if (moderated)
        await host
          .getByRole("combobox", { name: "Spielleitung", exact: true })
          .selectOption({ label: names[1] });
      await host.getByLabel("Wölfe", { exact: true }).fill("1");
      for (const label of [
        "Seherin",
        "Hexe",
        "Jäger",
        "Eine Spezialrolle zufällig weglassen",
        "Bürgermeister wählen",
      ])
        await host.getByLabel(label, { exact: true }).uncheck();
      // Moderiert mit Zeitlimit, automatisch im entspannten Tempo.
      await host
        .getByLabel("Tempo")
        .selectOption(moderated ? "timed" : "relaxed");
      if (moderated) {
        await host.getByLabel("Nachtphase (Sek.)").fill("30");
        await host.getByLabel("Wahlzeit (Sek.)").fill("35");
      }
      await button(host, "Einstellungen übernehmen").click();
      await expect(host.getByLabel("Spielmodus")).toHaveCount(0);
      for (const p of pages) await button(p, "Ich bin bereit").click();
      await button(host, "Partie starten").click();
      await expect(
        host.getByText(`0 von ${actors.length} haben ihre Karte gelesen`),
      ).toBeVisible();
      await expect
        .poll(spoken)
        .toContain(
          "Willkommen in Nachtrat. Jeder schaut sich jetzt heimlich seine Rolle an und bestätigt sie auf dem Handy. Lasst euch Zeit.",
        );
      await expect(button(table, "Privat öffnen")).toHaveCount(0);
      await expect(
        host.getByText("Lies deine Rolle in Ruhe.", { exact: true }),
      ).toBeVisible();
      const readCard = async (p: Page) => {
        await button(p, "Privat öffnen").click();
        await p.locator(".role-back").click();
        await expect(p.getByText("Zum Verdecken antippen.")).toBeVisible();
        await button(p, "Verbindlich bestätigen").click();
      };
      await readCard(actors[0]);
      await expect(actors[0].getByText("Warten auf die anderen")).toBeVisible();
      await Promise.all(actors.slice(1).map(readCard));
      const wolf = actors.find(
        (p) => latest.get(p)?.private?.role === "werewolf",
      )!;
      expect(wolf).toBeTruthy();
      expect(latest.get(host)?.moderator).toBeNull();
      if (moderated) {
        expect(latest.get(mod)?.private).toBeNull();
        // Die Kartenausgabe endet von selbst, sobald alle gelesen haben.
        await button(mod, "Nacht beginnen").click();
      }
      await expect(
        wolf.getByText("Einigt euch auf ein Ziel", { exact: false }),
      ).toBeVisible({ timeout: 75000 });
      if (!moderated)
        await expect(host.getByText("IN RUHE", { exact: true })).toBeVisible();
      // Nachts: Wer dran ist, sieht es. Alle anderen sehen „Augen zu“.
      await expect(wolf.getByText("Du bist dran. Augen auf!")).toBeVisible();
      const sleeper = actors.find((p) => p !== wolf)!;
      await expect(
        sleeper.getByText("Augen zu. Das Dorf schläft."),
      ).toBeVisible();
      await expect
        .poll(spoken)
        .toContain("Die Nacht bricht herein. Das ganze Dorf schläft ein.");
      if (!moderated)
        await Promise.all(
          actors
            .filter((p) => p !== wolf)
            .map((p) => button(p, "Für diese Phase bereit").click()),
        );
      await button(wolf, "Verbindlich bestätigen").click();
      await expect(
        wolf.getByText("Vom Server bestätigt", { exact: false }),
      ).toBeVisible();
      if (moderated) {
        await button(mod, "Phase abschließen").click();
        await expect(
          mod.getByRole("heading", { name: "Vor dem Morgengrauen" }),
        ).toBeVisible();
        await button(mod, "Phase abschließen").click();
      }
      await expect(button(host, "Abstimmung beginnen")).toBeVisible({
        timeout: 45000,
      });
      await expect(host.getByText(/^Heute Nacht/)).toBeVisible();
      await expect.poll(spoken).toContain("Es wird Tag. Das Dorf erwacht.");
      await button(host, "Abstimmung beginnen").click();
      const voteFor = async (p: Page) => {
        await expect(
          p.getByRole("group", { name: "Deine Stimme" }),
        ).toBeVisible();
        if (p !== wolf)
          await p
            .getByRole("group", { name: "Deine Stimme" })
            .getByRole("button", {
              name: latest.get(wolf)!.self.name,
              exact: true,
            })
            .click();
        await button(p, "Verbindlich bestätigen").click();
      };
      const first = actors.find((p) => p !== wolf)!;
      await voteFor(first);
      await expect(
        first.getByText("Deine Stimme ist abgegeben. Warten auf die anderen"),
      ).toBeVisible();
      await Promise.all(
        actors
          .filter((p) => p !== first)
          .map(async (p) => {
            await voteFor(p);
            await expect(
              p.getByText("Vom Server bestätigt", { exact: false }),
            ).toBeVisible();
          }),
      );
      await expect(
        host.getByText("Alle haben abgestimmt. Gleich wird ausgewertet"),
      ).toBeVisible();
      expect(await spoken()).toContain(
        "Die Diskussion ist vorbei. Stimmt jetzt geheim auf euren Handys ab.",
      );
      // Alle haben abgestimmt: nach kurzer Bedenkzeit wird ausgewertet.
      await expect(
        host.getByRole("heading", { name: "Das Dorf gewinnt." }),
      ).toBeVisible({ timeout: 55000 });
      await expect.poll(spoken).toContain("Das Dorf gewinnt!");
      if (moderated)
        await button(host, "Zurück in die Lobby, Rollen anpassen").click();
    }
    // Sofort nochmal: ohne Lobby und ohne Bereitmelden bekommen alle neue Karten.
    const finished = latest.get(host)!.public.gameId;
    await button(host, "Sofort nochmal, alles gleich").click();
    for (const p of pages)
      await expect(
        p.getByText("Lies deine Rolle in Ruhe.", { exact: true }),
      ).toBeVisible();
    await expect(
      host.getByText(`0 von ${pages.length} haben ihre Karte gelesen`),
    ).toBeVisible();
    expect(latest.get(host)!.public.gameId).not.toBe(finished);
  } finally {
    await Promise.all([...pages, table].map((p) => p.context().close()));
  }
});

test("Zwei Plätze auf einem Handy behalten getrennte Identitäten nach Übergabe", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Handy teilen" }).click();
  const create = async (name: string, pin: string) => {
    await page.getByLabel("Platzname").fill(name);
    await page.getByLabel("Neue persönliche PIN").fill(pin);
    await page
      .getByRole("button", { name: "Platz anlegen", exact: true })
      .click();
  };
  await create("Eins", "123456");
  await page.getByRole("button", { name: "Ein neues Dorf gründen" }).click();
  await expect(page.getByLabel("Raumcode")).toBeVisible();
  const code = await page.getByLabel("Raumcode").innerText();
  await page.getByRole("button", { name: "Sperren & weitergeben" }).click();
  await create("Zwei", "654321");
  await page.getByRole("button", { name: "Beitreten", exact: true }).click();
  await page.getByLabel("Raumcode").fill(code);
  await page.getByRole("button", { name: "Ins Dorf eintreten" }).click();
  await expect(page.getByText("Zwei · du", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sperren & weitergeben" }).click();
  await page
    .getByRole("combobox", { name: "Platz", exact: true })
    .selectOption({ label: "Eins" });
  await page.getByLabel("Persönliche PIN", { exact: true }).fill("000000");
  await page.getByRole("button", { name: "Platz entsperren" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByLabel("Persönliche PIN", { exact: true }).fill("123456");
  await page.getByRole("button", { name: "Platz entsperren" }).click();
  await expect(page.getByText("Eins · du", { exact: true })).toBeVisible();
});

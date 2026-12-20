import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

type Funnel = {
  clientsStatistic: { total: number };
  botMessagesStatistic: { total: number };
  buttonsStatistic: { total: number };
  "totalConversion ": number;
  ctr: number;
};

function report(stage: string): Funnel {
  return JSON.parse(readFileSync("samples/" + stage + ".json", "utf8")).data;
}

for (const stage of ["before", "after"]) {
  test(stage + " / счётчики соответствуют одному проходу", () => {
    const data = report(stage);
    expect(data.clientsStatistic.total).toBe(1);
    expect(data.botMessagesStatistic.total).toBe(1);
    expect(data.buttonsStatistic.total).toBe(stage === "before" ? 0 : 1);
  });

  test(stage + " / доля открытий ссылки", () => {
    const data = report(stage);
    const received = data.botMessagesStatistic.total;
    expect(received).toBeGreaterThan(0);
    const percent = 100 * data.buttonsStatistic.total / received;
    expect(data.ctr).toBe(percent);
    // В ответе сервера после имени поля есть пробел.
    expect(data["totalConversion "]).toBe(percent);
  });
}

test("переход не создаёт ещё одного участника", () => {
  const before = report("before");
  const after = report("after");
  expect(after.clientsStatistic.total).toBe(before.clientsStatistic.total);
  expect(after.buttonsStatistic.total - before.buttonsStatistic.total).toBe(1);
});

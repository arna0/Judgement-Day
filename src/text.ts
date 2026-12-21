import { ACT_TWO_TIMESTAMPS, type Route } from './game.ts';

type Line = { speaker: string; line: string };

export const interview: readonly Line[] = [
  { speaker: "Воронова", line: "Чья это подпись?" },
  { speaker: "Марат", line: "Моя." },
  { speaker: "Воронова", line: "Под распоряжением?" },
  { speaker: "Марат", line: "Покажите оборот." },
];

export const nightInterview: readonly Line[] = [
  { speaker: "Воронова", line: `На служебной копии стоит ${ACT_TWO_TIMESTAMPS[0]}. Вы помните это время?` },
  { speaker: "Марат", line: "Не помню. Помню, как принтер зажевал край, а в проулке опять ждали тепло." },
  { speaker: "Воронова", line: "Тогда вернёмся в ночную смену. Найдите того, кто записывал время." },
];

export const kioskQuote = "В списке опять не моё имя. Своё я на обороте написала. Жетон под кружкой.";
export const slipLine = "Не лифт. Насос. Я слышал насос.";

export function recap(witness: boolean, damage: boolean, slip: boolean): readonly Line[] {
  return [
    ...(slip ? [
      { speaker: "Воронова", line: "Вы сказали, лифт ещё работал." },
      { speaker: "Марат", line: slipLine },
    ] : []),
    { speaker: "Воронова", line: "Лицевая сторона: подпись видна, поле не попало в копию." },
    { speaker: "Воронова", line: "Оборот: ваша подпись в графе «Получил». Это расписка, не распоряжение." },
    { speaker: "Протокол", line: witness ? "Ада, дежурная: проверить свидетеля." : "По этой записи дежурная не опознана." },
    { speaker: "Протокол", line: damage ? "Ремонтный дрон повреждён." : "У ремонтного дрона повреждений нет." },
  ];
}

export function recapActTwo(witness: boolean, route: Route | null): readonly Line[] {
  const [copy, register] = ACT_TWO_TIMESTAMPS;
  return [
    { speaker: "Воронова", line: `На служебной копии квитанции К‑17 стоит ${copy}.` },
    { speaker: "Марат", line: "Часа я не помню. Помню, что принтер зажевал край." },
    { speaker: "Ада", line: witness
      ? "Вы уже записали, как меня зовут. Теперь запишите, что я видела."
      : "Ада. Запишите, пожалуйста, без второй «д»." },
    route === 'paper'
      ? { speaker: "Протокол · бумажный журнал", line: "Дежурная помнит, что выдачу возобновили после паузы. Её слова записали отдельно. Имена жильцов остались в журнале." }
      : { speaker: "Протокол · журнал автоматики", line: "Контрольная лента подтвердила паузу и возобновление выдачи. Кто принял квитанцию, лента не сообщает." },
    { speaker: "Воронова", line: `Одна квитанция, две отметки: копия ${copy}, независимый журнал выдачи ${register}. Мы знаем, что записи расходятся. Мы пока не знаем почему.` },
  ];
}

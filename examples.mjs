function archive(end, observed) {
  return {
    title: 'Baldwin · ' + end,
    zh: '鲍德温县 · ' + end,
    description:
      'EPA AQS 01-003-0010, POC 3 · 12 hours ending ' +
      end +
      ' UTC (hour start). Measured PM₂.₅ with a hypothetical ±1.0 µg/m³ range, clipped at zero.',
    descriptionZh:
      'EPA AQS 01-003-0010，POC 3 · 末小时起点为 ' +
      end +
      ' UTC。PM₂.₅ 为实测，假设每小时可变动 ±1.0 µg/m³，下限不低于零。',
    observed,
    hours: observed.map((v) => [Math.max(0, v - 10), v + 10]),
  }
}
export const examples = [
  archive('2023-09-15 23:00', [148, 113, 85, 76, 117, 144, 120, 110, 114, 131, 140, 99]),
  archive('2023-06-09 11:00', [166, 190, 172, 143, 117, 106, 155, 124, 134, 139, 120, 122]),
  archive('2023-01-10 11:00', [92, 90, 39, 85, 32, 66, 95, 71, 64, 89, 75, 75]),
  {
    title: 'One uncertain hour',
    zh: '仅一小时不确定',
    description:
      'Synthetic stress case. Only the oldest reading varies. It changes its own influence on the result.',
    descriptionZh: '合成反例。仅最早的一次读数可变，它也会改变自己的权重。',
    hours: Array.from({ length: 12 }, (_, i) => (i === 11 ? [0, 300] : [100, 100])),
    observed: null,
  },
]

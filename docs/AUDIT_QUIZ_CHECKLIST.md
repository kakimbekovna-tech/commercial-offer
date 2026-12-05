# Аудит: 3-шаговый квиз-калькулятор + WhatsApp лид

Дата: 2026-12-01  
Продукт: «КП-за-Минуту»  
Виджет: `ProposalQuizCalculator` на `/p/[slug]`

## Чек-лист ТЗ

| # | Требование | Статус | Доказательство |
| --- | --- | --- | --- |
| 1 | Ровно 3 шага, прогресс 33% → 66% → 100% | ✅ | `currentStep: 1\|2\|3`, `progressPct`, подпись «Шаг X из 3» |
| 2 | Шаг 1: 3 карточки услуг, иконки, disabled «Далее» без выбора | ✅ | `StepService` + `disabled={currentStep === 1 && !selectedService}` |
| 3 | Шаг 2: ползунок объёма + опции (срочность +20%, материалы, доставка / позиции КП) | ✅ | `StepVolumeOptions` |
| 4 | Live-пересчёт + `formatMoney` (₸) | ✅ | `calculateQuizEstimate` + закреплённый блок «Предварительный расчет / Итоговая смета» |
| 5 | Шаг 3: имя + телефон, кнопка WhatsApp | ✅ | `StepLead` + POST `/api/p/[slug]/lead` + `wa.me` |
| 6 | «Назад» сохраняет ответы | ✅ | Состояние в `useState`, шаг меняется без сброса |
| 7 | Анимация переходов без скачка | ✅ | `.quiz-step-panel` + `min-height` + `transition-all duration-300` на прогресс-баре |
| 8 | Telegram-уведомление владельцу | ✅ | `notifyQuizLead` / `QUIZ_LEAD` |
| 9 | Мобильная сетка 375px без гориз. скролла | ✅ | `grid-cols-1 sm:grid-cols-3`, `max-w` контейнеры |

## Файлы

- `src/components/proposal/ProposalQuizCalculator.tsx`
- `src/lib/quiz-calculator.ts`
- `src/app/api/p/[slug]/lead/route.ts`
- `src/lib/telegram.ts` (`notifyQuizLead`)
- `src/lib/notifications.ts` (`QUIZ_LEAD`)
- `src/app/globals.css` (анимации шагов)

## Ручная проверка

1. Открыть активное `/p/<slug>`.
2. На шаге 1 «Далее» disabled → выбрать карточку → 33%→66%.
3. Двигать ползунок / чекбоксы → сумма меняется в ₸.
4. «Назад» → ответы на месте.
5. Шаг 3: валидация пустых полей; валидный сабмит → Telegram + WhatsApp.
6. DevTools → iPhone SE (375): нет горизонтального скролла.

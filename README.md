# serepo — iOS Sideload Repository

Персональный JSON-источник и веб-витрина для установки и автоматического обновления iOS-приложений через **Feather**, **ESign**, **AltStore**, **SideStore**, **KSign**, **GBox** и **Scarlet**.

- **Витрина:** https://c3h999.github.io/serepo/
- **Ссылка на JSON-источник:** `https://c3h999.github.io/serepo/apps.json`

## Приложения в репозитории

| Приложение | Bundle ID | Обновление |
| --- | --- | --- |
| **Едем Пермь** | `ru.edemperm.app` | Автоматически из [c3h999/EdemPerm](https://github.com/c3h999/EdemPerm/releases) |
| **Сессия Политех** | `com.polytech.schedule.app` | Зеркало `.ipa` в релизах `serepo` (`polytech-v*`) |
| **SoundCloud RU** | `com.soundcloud.TouchApp` | Сборка `.ipa` в релизах `serepo` (`soundcloud-ru-v*`) |

## Как добавить источник на iPhone

- **Feather:** откройте [витрину](https://c3h999.github.io/serepo/) в Safari и нажмите **«Открыть в Feather»** (или вставьте URL `https://c3h999.github.io/serepo/apps.json` в *Источники → +*).
- **ESign / KSign / GBox:** скопируйте `https://c3h999.github.io/serepo/apps.json` → *App Store / Источники → + → Вставить*.
- **AltStore / SideStore:** нажмите соответствующую кнопку на витрине.

## Как обновить или добавить приложение

- **Едем Пермь** обновляется само: GitHub Actions проверяет новые релизы каждые 6 часов (или можно запустить вручную во вкладке **Actions → Update serepo Source & Deploy Pages**).
- **Сессия Политех / SoundCloud RU:** создайте новый Release в `c3h999/serepo` с тегом `polytech-vX.Y.Z` или `soundcloud-ru-vX.Y.Z` и прикрепите `.ipa` — workflow автоматически пересоберёт `docs/apps.json` и обновит витрину.
- **Новое приложение:** добавьте запись в `catalog.json` и иконку в `docs/assets/`, затем сделайте push в `main`.

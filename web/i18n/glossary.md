# Глоссарий переводов UI

| zh | en | ru | comment |
|---|---|---|---|
| 槽 / 槽位 | slot | слот | Место под аккаунт в VM/контейнере |
| 号池 / 账号池 | account pool | пул аккаунтов | |
| 席位 | seat | место | |
| 执行位 | execution slot | слот выполнения | |
| 节点 | node | узел | Узел кластера |
| 实例 | instance | экземпляр | |
| 宿主机 / 宿主 | host | хост | |
| 凭证 | credentials | учётные данные | |
| 调度 | scheduling | планирование | 不可调度 → unschedulable / исключить из планирования |
| 上游 | upstream | upstream | В ru не переводится |
| 代理 | proxy | прокси | В контексте Claude Code (/Users, /home) — agent / агент |
| 出口 | egress | выход | Привязанный к аккаунту egress-прокси |
| 直连 | direct | напрямую / прямой | API 直连 → Direct API / Прямой API |
| 渠道 | channel | канал | Канал загрузки (CF R2 / GitHub) |
| 密钥 | key | ключ | API 密钥 → API key / API-ключ |
| 用量 | usage | расход | |
| 已用 | used | использовано | |
| 额度 / 配额 | quota | квота | |
| 窗口 | window | окно | 5h / 7d окна квоты; 空闲窗口 → idle window / окно простоя |
| 重置 | reset | сброс | |
| 闸 / 闸门 | gate | ограничитель | Локальный мягкий лимит использования |
| 闸线 | gate threshold | порог | 5h 闸线 → 5h gate threshold / Порог 5h |
| 限制 / 上限 | limit | лимит | |
| 受限 | limited | ограничено | |
| 冷却 | cooldown | охлаждение | |
| 熔断 | circuit breaker | автоотключение | |
| 429 下沉 | 429 demotion | понижение после 429 | Аккаунт уходит в конец очереди после 429 |
| 粘性 | stickiness / sticky | привязка | Привязка сессии к аккаунту |
| 会话 | session | сессия | |
| 排队 | queued | в очереди | |
| 并发 | concurrency | параллельность | |
| 续热 / 预热 | keep-warm / warm-up | автоподогрев / прогрев | |
| 内核 | kernel | ядро | Имена вроде crag-kernel, codex-kernel не переводятся |
| 核心提示词 | core prompt | основной промпт | |
| 提示词 | prompt | промпт | |
| 注入 | injection | инъекция | 0注入 → Zero injection / Без инъекций |
| 直通 / 透传 | passthrough / passed through | прямая передача / передаётся как есть | |
| 计费头 | billing header | заголовок биллинга | |
| 按量计费 | pay-as-you-go | оплата по факту | |
| 授权 (CRAG) | license | лицензия | В контексте Claude Code / OAuth — authorization / авторизация |
| 授权名额 | license seats | лицензионные места | |
| 授权额度 | license quota | лицензионная квота | |
| 兑换 | redeem | активировать | |
| 兑换码 | redemption code | код активации | |
| 订阅码 | subscription code | код подписки | |
| 回收 | reclaim | возврат | Возврат квоты / слотов |
| 签名载荷 | signed payload | подписанный пакет | |
| 载荷 (Debug) | payload | размер данных | Debug 载荷上限 → Debug payload limit |
| 卡 / 重置卡 | card / reset card | карта / карта сброса | 5 小时卡, Fable 卡, 全量卡 |
| 积分 | credits | кредиты | |
| 探测 / 检测 | probe / check | проверка | |
| 告警 | alert | оповещение | |
| 预警 | advance warning | предупреждение | |
| 拒答 | refusal | отказ | |
| 封号 | ban | бан | |
| 遥测 | telemetry | телеметрия | |
| 初装 | initial setup | первичная настройка | |
| 控制面 | control plane | плоскость управления | |
| 台 | machines | машин | Счётное слово для хостов/VM |
| 默认 | default | по умолчанию | |
| 家族亲和 | model family affinity | привязка к семейству моделей | Стратегия планирования |
| 粘性会话 | sticky session | сессия с привязкой | |
| 粘性溢出 | sticky session overflow | переполнение узла привязки | |
| 冷却兜底 | cooldown fallback | резервный выбор при охлаждении | |
| 轮询 | round robin | циклический выбор | |
| 加权轮询 | weighted round robin | взвешенный циклический выбор | |
| 蒸馏检测 | distillation detection | выявление дистилляции | |
| 会话占位 | session seats | места сессий | |
| 供应商 | supplier | поставщик | |
| 热力卡片矩阵 | card heatmap | тепловая карта слотов | |
| 路径轴 | path | маршрут | Ось оценки состояния слота, рядом с 凭据轴 и 容量轴 |
| 推理内核 | inference kernel | ядро инференса | |
| 自定义规格 | custom spec | своя конфигурация | |
| 家族模式 | family mode | семейный режим | Основная сессия и её субагенты делят места сессий одной VM |
| 兑换券 | voucher | ваучер | |
| 机器码 | machine ID | идентификатор машины | Привязка лицензии CRAG к слоту |
| 播种 / 种子 | seeding / seed | задание начальных данных / начальные данные | |
| 换票 | token exchange | обмен токенов | |
| 遮蔽 | masking | маскирование | Скрытие расхода токенов промпта в ответах |
| 周仓拆分 | split weekly quota | разделение недельной квоты | |
| 模型降级 | model degradation | деградация модели | Результат проверки модели |
| 分组池 | group pool | групповой пул | |
| 权重等级 | weight tier | уровень веса | |
| 思考强度 | reasoning effort | уровень рассуждения | |
| 换新密钥 | rotate key | заменить ключ | |
| 脱敏 | redaction | обезличивание | |
| 硬正则 | blocking regexes | блокирующие регулярные выражения | |
| 决策模型 | decision model | модель принятия решений | |
| 拒答指纹 | refusal fingerprint | отпечаток отказа | |
| 收割包装 | harvesting wrappers | обёртки для сбора данных | |
| 分片 | shard | шард | |
| 自动回填 | automatic updates | автопополнение | Правила, пополняемые по ошибкам 400 |
| 预检硬规则 | hard pre-checks | жёсткие предварительные проверки | |
| 降级路由 | fallback routing | резервная маршрутизация | |
| 防噪 | noise reduction | фильтрация уведомлений | |
| 商用 400 | commercial 400 | коммерческий режим 400 | |
| 净化 | sanitization | очистка | WAF 429 前置净化 |
| 行为指引 | behavior guidelines | правила поведения | Раздел системного промпта |
| 动态边界 | dynamic boundary | динамическая граница | Маркер в системном промпте |
| 处理方式： | How to fix: | Как исправить: | Префикс подсказок по ошибкам аккаунта |
| 热切号 | hot account switch | горячее переключение аккаунта | |
| 探针 | probe | проверка | |
| 降智信号 | degradation signal | сигнал деградации | |
| 生图专属密钥 | image-only key | ключ только для изображений | |
| 外来会话 | external session | внешняя сессия | |
| 被动流量检测 | passive traffic check | пассивная проверка трафика | |
| 实扣 | charged | списано | |
| 终价 | final price | итоговая цена | |
| 目录价 | list price | цена по каталогу | |
| 实际价 | usage-based price | цена по расходу | |
| 思考签名 | thinking signature | подпись рассуждений | |
| 清洗 | sanitization | очистка | |
| 业务流量 | live traffic | рабочий трафик | |
| 复测 | retest | повторная проверка | |
| 免打扰时段 | quiet hours | часы тишины | |
| 证据文件 | evidence files | файлы диагностики | |
| 首字 | first token | первый токен | |
| 输出中断 | output interruption | обрыв вывода | |
| 音频探针 | audio probe | аудиопроверка | |
| 待办 | To-do | Задачи | |
| 方格树 | Tile tree | Дерево плиток | |
| 简明巡检 | Quick overview | Краткий обзор | |
| 详细运维 | Detailed operations | Подробное управление | |

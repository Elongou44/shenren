#!/bin/bash
# 开发数据库自动备份：每半小时由平台定时任务调用
# 使用 SQLite 在线备份 API 生成一致性快照，保留最新 50 份
set -euo pipefail

PROJECT_DIR="/workspace/projects/shenren-zhengfeng"
DB="$PROJECT_DIR/prisma/dev.db"
BACKUP_DIR="$PROJECT_DIR/prisma/backups"
MAX_KEEP=50

mkdir -p "$BACKUP_DIR"

if [ ! -f "$DB" ]; then
  echo "错误：数据库文件不存在 $DB"
  exit 1
fi

# 文件名带本地时间戳
STAMP=$(date +%Y%m%d-%H%M%S)
DEST="$BACKUP_DIR/dev-$STAMP.db"
TMP="$BACKUP_DIR/.dev-$STAMP.db.tmp"

# Python sqlite3 backup API：在线一致性备份，避免直接 cp 到写入中的库
python3 - "$DB" "$TMP" <<'PY'
import sqlite3, sys
src_path, dst_path = sys.argv[1], sys.argv[2]
src = sqlite3.connect(f"file:{src_path}?mode=ro", uri=True)
dst = sqlite3.connect(dst_path)
with dst:
    src.backup(dst)
dst.close()
src.close()
PY

mv "$TMP" "$DEST"

# 按文件名（时间戳）升序，删除超出 50 份的最旧备份
mapfile -t OLDFILES < <(ls -1 "$BACKUP_DIR"/dev-*.db 2>/dev/null | sort)
TOTAL=${#OLDFILES[@]}
if [ "$TOTAL" -gt "$MAX_KEEP" ]; then
  REMOVE_COUNT=$((TOTAL - MAX_KEEP))
  for ((i = 0; i < REMOVE_COUNT; i++)); do
    rm -f "${OLDFILES[$i]}"
  done
  echo "清理旧备份 $REMOVE_COUNT 份"
fi

FINAL=$(ls -1 "$BACKUP_DIR"/dev-*.db 2>/dev/null | wc -l)
echo "[$(date '+%Y-%m-%d %H:%M:%S')] 备份成功: $(basename "$DEST") | 当前保留 $FINAL/$MAX_KEEP 份"

import sqlite3,json,sys
q=json.load(sys.stdin);c=sqlite3.connect(q['file']);c.row_factory=sqlite3.Row
if hasattr(c,"setlimit"):c.setlimit(sqlite3.SQLITE_LIMIT_COMPOUND_SELECT,5)
try:
 out=[]
 for x in q['queries']:
  before=c.total_changes;cur=c.execute(x['sql'],x['args']);rows=[dict(r) for r in cur.fetchall()];out.append({'results':rows,'meta':{'changes':c.total_changes-before}})
 c.commit();print(json.dumps(out))
except Exception as e:
 c.rollback();print(str(e),file=sys.stderr);sys.exit(1)

/**
 * Cria um usuário de demonstração com tarefas de exemplo.
 *   E-mail: demo@andamo.dev   Senha: demo1234
 * Executar: npm run db:seed (após npm run db:migrate)
 */
import { addDays, toISODate, type TaskPriority, type TaskStatus } from "@andamo/shared";
import { hashPassword } from "../lib/password";
import { columnRepository } from "../modules/projects/column.repository";
import { userRepository } from "../modules/users/user.repository";
import { workspaceRepository } from "../modules/workspaces/workspace.repository";
import { db } from "./index";
import { migrate } from "./migrate";

const EMAIL = "demo@andamo.dev";
const today = toISODate();

const tasks: Array<[string, string | null, TaskPriority, TaskStatus, string | null]> = [
  ["Definir requisitos", "Levantar os fluxos principais com o time", "alta", "done", null],
  ["Modelar banco de dados", "Tabelas users e tasks no PostgreSQL", "alta", "done", null],
  ["Implementar API REST", "Express + TypeScript + validação com Zod", "alta", "doing", addDays(today, 1)],
  ["Conectar front-end com React Query", null, "media", "doing", addDays(today, 3)],
  ["Escrever testes automatizados", null, "media", "todo", addDays(today, 5)],
  ["Configurar deploy no Render", null, "baixa", "todo", null],
  ["Atualizar o README", "Documentar comandos e variáveis de ambiente", "baixa", "todo", addDays(today, -1)],
];

await migrate(db);

await db.transaction(async (tx) => {
  // Recria só a conta demo. O workspace pessoal sai antes (workspaces.owner_id impede excluir o dono).
  await tx.query("DELETE FROM workspaces WHERE is_personal AND owner_id IN (SELECT id FROM users WHERE email = $1)", [EMAIL]);
  await tx.query("DELETE FROM users WHERE email = $1", [EMAIL]);

  const user = await userRepository.create({ name: "Usuário Demo", email: EMAIL, passwordHash: await hashPassword("demo1234") }, tx);
  await workspaceRepository.createPersonal(user.id, user.name, tx);
  const target = (await workspaceRepository.defaultProject(user.id, tx))!;
  const columns = await columnRepository.list(target.projectId, tx);

  const positions: Record<string, number> = {};
  for (const [title, description, priority, status, dueDate] of tasks) {
    const position = (positions[status] = (positions[status] ?? -1) + 1);
    const { rows } = await tx.query<{ id: string }>(
      `INSERT INTO tasks (workspace_id, project_id, column_id, user_id, title, description, priority, status, position, due_date, completed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
      [
        target.workspaceId, target.projectId, columns.find((c) => c.category === status)!.id, user.id,
        title, description, priority, status, position, dueDate, status === "done" ? new Date() : null,
      ],
    );
    // Atribuída ao demo: aparece em "Minhas tarefas" e no aviso de prazos.
    await tx.query("INSERT INTO task_assignees (task_id, user_id) VALUES ($1, $2)", [rows[0].id, user.id]);
  }
});

console.log(`🌱 Seed concluído. Login: ${EMAIL} / demo1234`);
await db.close();

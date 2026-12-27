import type { RequestHandler } from 'express';
import type { GetPermissionSettingsUseCase } from '../../../application/use-cases/permissions/get-permission-settings.use-case.js';
import type { GetUserPermissionsUseCase } from '../../../application/use-cases/permissions/get-user-permissions.use-case.js';
import type { SetPermissionRuleUseCase } from '../../../application/use-cases/permissions/set-permission-rule.use-case.js';
import { accessUserIdParamSchema, setPermissionRuleBodySchema } from '../schemas/access.schemas.js';

export class PermissionController {
  constructor(
    private readonly getPermissionSettingsUseCase: GetPermissionSettingsUseCase,
    private readonly setPermissionRuleUseCase: SetPermissionRuleUseCase,
    private readonly getUserPermissionsUseCase: GetUserPermissionsUseCase,
  ) {}

  getSettings: RequestHandler = async (_request, response) => {
    const settings = await this.getPermissionSettingsUseCase.execute();
    response.status(200).json({ data: settings });
  };

  setRule: RequestHandler = async (request, response) => {
    const input = setPermissionRuleBodySchema.parse(request.body);
    const rule = await this.setPermissionRuleUseCase.execute(input);
    response.status(200).json({ data: rule });
  };

  getUserPermissions: RequestHandler = async (request, response) => {
    const { userId } = accessUserIdParamSchema.parse(request.params);
    const permissions = await this.getUserPermissionsUseCase.execute(userId);
    response.status(200).json({ data: permissions });
  };
}

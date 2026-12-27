import { describe, expect, it } from 'vitest';
import { Department } from '../../../src/domain/entities/department.entity.js';
import { Designation } from '../../../src/domain/entities/designation.entity.js';
import {
  PermissionRule,
  type PermissionTargetType,
} from '../../../src/domain/entities/permission-rule.entity.js';

describe('Department entity', () => {
  it('normalizes names, renames, and validates', () => {
    const department = Department.create({ name: '  Operations  ' });
    expect(department.toProps()).toEqual({ id: '', name: 'Operations' });

    const renamed = Department.rename(department.toProps(), ' Supply ');
    expect(renamed.toProps()).toEqual({ id: '', name: 'Supply' });

    expect(() => Department.create({ name: '' })).toThrowError(/Department name/);
    expect(() => Department.create({ name: 'x'.repeat(61) })).toThrowError(/Department name/);
  });
});

describe('Designation entity', () => {
  it('normalizes names, renames, and validates', () => {
    const designation = Designation.create({ name: '  Operations Executive  ' });
    expect(designation.toProps()).toEqual({
      id: '',
      name: 'Operations Executive',
    });

    const renamed = Designation.rename(designation.toProps(), ' Operations Manager ');
    expect(renamed.toProps()).toEqual({
      id: '',
      name: 'Operations Manager',
    });

    expect(() => Designation.create({ name: '' })).toThrowError(/Designation name/);
  });
});

describe('PermissionRule entity', () => {
  it('deduplicates and orders permissions in catalog order', () => {
    const rule = PermissionRule.create({
      targetType: 'department',
      targetId: ' department-operations ',
      permissions: ['users.manage', 'supply.stays', 'supply.stays'],
    });

    expect(rule.toProps()).toEqual({
      id: '',
      targetType: 'department',
      targetId: 'department-operations',
      permissions: ['supply.stays', 'users.manage'],
    });
  });

  it('rejects invalid keys, target types, and targets', () => {
    expect(() =>
      PermissionRule.create({
        targetType: 'department',
        targetId: 'department-operations',
        permissions: ['not.a.permission' as never],
      }),
    ).toThrowError(/valid permissions/i);

    expect(() =>
      PermissionRule.create({
        targetType: 'team' as PermissionTargetType,
        targetId: 'department-operations',
        permissions: [],
      }),
    ).toThrowError(/target/i);

    expect(() =>
      PermissionRule.create({ targetType: 'department', targetId: '', permissions: [] }),
    ).toThrowError(/target/i);
  });

  it('updates permissions while keeping the rule id and target', () => {
    const existing = PermissionRule.restore({
      id: 'rule-1',
      targetType: 'designation',
      targetId: 'designation-operations-manager',
      permissions: ['supply.stays'],
    });
    const updated = PermissionRule.update(existing.toProps(), ['users.manage', 'users.view']);

    expect(updated.toProps()).toEqual({
      id: 'rule-1',
      targetType: 'designation',
      targetId: 'designation-operations-manager',
      permissions: ['users.view', 'users.manage'],
    });
  });

  it('copies the permissions array on restore/toProps', () => {
    const rule = PermissionRule.restore({
      id: 'rule-1',
      targetType: 'department',
      targetId: 'department-operations',
      permissions: ['supply.stays'],
    });
    const props = rule.toProps();
    props.permissions.push('users.view');
    expect(rule.toProps().permissions).toEqual(['supply.stays']);
  });
});

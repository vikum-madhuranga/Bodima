import React, { useState } from 'react';
import { 
  Users, 
  UserPlus, 
  Edit2, 
  Trash2, 
  Phone, 
  Search, 
  Calendar, 
  Building2, 
  DoorOpen, 
  X,
  CreditCard,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { api } from '../api';

export default function TenantsView({ 
  tenants, 
  rooms, 
  properties, 
  onRefresh, 
  notify, 
  confirm 
}) {
  const [search, setSearch] = useState('');
  const [expandedProps, setExpandedProps] = useState({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState(null);

  const [form, setForm] = useState({
    room_id: '',
    full_name: '',
    gender: 'Male',
    nic_or_reg_no: '',
    phone: '',
    check_in_date: new Date().toISOString().substring(0, 10)
  });

  const handleOpenAdd = () => {
    if (rooms.length === 0) {
      notify('Please configure rooms first before registering tenants.', 'error');
      return;
    }

    const defaultGender = 'Male';
    const availableRoom = rooms.find((r) => Number(r.vacant_beds) > 0 && r.gender_type === 'Boys') ||
                          rooms.find((r) => Number(r.vacant_beds) > 0) ||
                          rooms[0];

    if (!rooms.some((r) => Number(r.vacant_beds) > 0)) {
      notify('All registered rooms are currently at full capacity! Add more rooms or adjust capacity.', 'error');
    }

    setEditingTenant(null);
    setForm({
      room_id: availableRoom ? availableRoom.room_id : (rooms[0]?.room_id || ''),
      full_name: '',
      gender: defaultGender,
      nic_or_reg_no: '',
      phone: '',
      check_in_date: new Date().toISOString().substring(0, 10)
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (tenant) => {
    setEditingTenant(tenant);
    setForm({
      room_id: tenant.room_id,
      full_name: tenant.full_name,
      gender: tenant.gender || 'Male',
      nic_or_reg_no: tenant.nic_or_reg_no,
      phone: tenant.phone,
      check_in_date: tenant.check_in_date
    });
    setIsModalOpen(true);
  };

  const handleGenderChange = (newGender) => {
    const currentRoom = rooms.find((r) => Number(r.room_id) === Number(form.room_id));
    let newRoomId = form.room_id;

    const isCurrentIncompatible = currentRoom && (
      (newGender === 'Female' && currentRoom.gender_type === 'Boys') ||
      (newGender === 'Male' && currentRoom.gender_type === 'Girls')
    );

    if (isCurrentIncompatible || !currentRoom) {
      const compatibleRoom = rooms.find((r) => 
        (newGender === 'Female' ? r.gender_type === 'Girls' : r.gender_type === 'Boys') &&
        Number(r.vacant_beds) > 0
      ) || rooms.find((r) => 
        (newGender === 'Female' ? r.gender_type === 'Girls' : r.gender_type === 'Boys')
      );

      if (compatibleRoom) {
        newRoomId = compatibleRoom.room_id;
      }
    }

    setForm((prev) => ({
      ...prev,
      gender: newGender,
      room_id: newRoomId
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();

    const phoneClean = form.phone.trim();
    if (!/^0[0-9]{9}$/.test(phoneClean)) {
      notify('Phone number must be a valid 10-digit number (e.g. 0771234567 or 0714567890)', 'error');
      return;
    }

    const selectedRoom = rooms.find((r) => Number(r.room_id) === Number(form.room_id));
    if (selectedRoom) {
      if (form.gender === 'Female' && selectedRoom.gender_type === 'Boys') {
        notify('A female tenant cannot be assigned to a Boys hostel room!', 'error');
        return;
      }
      if (form.gender === 'Male' && selectedRoom.gender_type === 'Girls') {
        notify('A male tenant cannot be assigned to a Girls hostel room!', 'error');
        return;
      }
    }

    try {
      if (editingTenant) {
        await api.updateTenant({
          tenant_id: editingTenant.tenant_id,
          ...form,
          phone: phoneClean
        });
        notify('Tenant details updated successfully!', 'success');
      } else {
        await api.createTenant({
          ...form,
          phone: phoneClean
        });
        notify('Tenant registered and assigned to room successfully!', 'success');
      }
      setIsModalOpen(false);
      onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = (tenant) => {
    confirm({
      title: 'Delete Tenant',
      message: `Are you sure you want to remove tenant "${tenant.full_name}" (${tenant.nic_or_reg_no})? MySQL Foreign Key constraints will prevent deletion if this tenant has recorded rent payments.`,
      confirmText: 'Remove Tenant',
      onConfirm: async () => {
        try {
          await api.deleteTenant(tenant.tenant_id);
          notify('Tenant removed successfully!', 'success');
          onRefresh();
        } catch (err) {
          notify(err.message, 'error');
        }
      }
    });
  };

  const filteredTenants = tenants.filter((t) => {
    const q = search.toLowerCase();
    return (
      t.full_name.toLowerCase().includes(q) ||
      t.nic_or_reg_no.toLowerCase().includes(q) ||
      t.phone.toLowerCase().includes(q) ||
      t.property_name.toLowerCase().includes(q) ||
      t.room_number.toLowerCase().includes(q)
    );
  });

  const propertyGroups = Object.values(
    filteredTenants.reduce((acc, tenant) => {
      const propId = String(tenant.property_id || tenant.property_name);
      if (!acc[propId]) {
        acc[propId] = {
          property_id: propId,
          property_name: tenant.property_name,
          gender_type: tenant.gender_type || 'Boys',
          owner_name: tenant.owner_name || '',
          tenants: [],
          roomIds: new Set(),
          totalPayments: 0,
        };
      }
      acc[propId].tenants.push(tenant);
      acc[propId].roomIds.add(tenant.room_id);
      acc[propId].totalPayments += Number(tenant.total_payments_count) || 0;
      return acc;
    }, {})
  );

  const togglePropertyExpand = (propId) => {
    setExpandedProps((prev) => ({
      ...prev,
      [propId]: !prev[propId],
    }));
  };

  return (
    <div>
      <div className="filter-bar">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input 
            type="text" 
            className="form-control" 
            placeholder="Search tenant by name, NIC / Student Reg No, room, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <button className="btn btn-primary btn-sm" onClick={handleOpenAdd}>
          <UserPlus size={16} /> Register Tenant
        </button>
      </div>

      {filteredTenants.length === 0 ? (
        <div className="glass-card empty-state">
          <Users className="empty-state-icon" />
          <h4>No Tenants Found</h4>
          <p>{search ? 'No tenant matched your search query.' : 'Register university students or tenants to boarding rooms.'}</p>
          {!search && (
            <button className="btn btn-primary btn-sm" style={{ marginTop: '16px' }} onClick={handleOpenAdd}>
              <UserPlus size={16} /> Register First Tenant
            </button>
          )}
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Property / Tenant Details</th>
                <th>NIC / Reg No</th>
                <th>Contact</th>
                <th>Boarding Room</th>
                <th>Check-in Date</th>
                <th>Rent Payments</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {propertyGroups.map((group) => {
                const isExpanded = search.trim() !== '' || !!expandedProps[group.property_id];

                return (
                  <React.Fragment key={group.property_id}>
                    <tr
                      onClick={() => togglePropertyExpand(group.property_id)}
                      style={{
                        background: '#F8FAFC',
                        cursor: 'pointer',
                        userSelect: 'none'
                      }}
                    >
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-label={isExpanded ? `Collapse ${group.property_name}` : `Expand ${group.property_name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePropertyExpand(group.property_id);
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '26px',
                              height: '26px',
                              borderRadius: '6px',
                              border: '1px solid #CBD5E1',
                              background: '#FFFFFF',
                              color: '#475569',
                              cursor: 'pointer',
                              flexShrink: 0
                            }}
                          >
                            {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                          </button>
                          <Building2 size={17} style={{ color: '#059669', flexShrink: 0 }} />
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                                {group.property_name}
                              </span>
                              <span style={{
                                fontSize: '0.74rem',
                                fontWeight: 600,
                                color: '#475569',
                                background: '#E2E8F0',
                                padding: '2px 8px',
                                borderRadius: '9999px'
                              }}>
                                {group.tenants.length} {group.tenants.length === 1 ? 'Tenant' : 'Tenants'}
                              </span>
                            </div>
                            {group.owner_name && (
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                Owner: {group.owner_name}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge badge-gender-${group.gender_type.toLowerCase()}`} style={{ fontSize: '0.74rem', padding: '3px 10px' }}>
                          {group.gender_type} Hostel
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>—</td>
                      <td>
                        <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {group.roomIds.size} {group.roomIds.size === 1 ? 'Room' : 'Rooms'}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>—</td>
                      <td>
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-silver)', fontWeight: 500 }}>
                          {group.totalPayments} log(s) total
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                        {isExpanded ? 'Click to collapse' : 'Click to expand'}
                      </td>
                    </tr>

                    {isExpanded && group.tenants.map((t) => (
                      <tr key={t.tenant_id} style={{ background: '#FFFFFF' }}>
                        <td>
                          <div style={{
                            marginLeft: '12px',
                            paddingLeft: '18px',
                            borderLeft: '2px solid #CBD5E1'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{t.full_name}</span>
                              <span className={`badge badge-gender-${(t.gender || 'male').toLowerCase()}`}>
                                {t.gender || 'Male'}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              ID: #{t.tenant_id}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span style={{ fontFamily: 'monospace', color: 'var(--text-primary)', background: '#F1F5F9', padding: '3px 8px', borderRadius: '6px', border: '1px solid #CBD5E1' }}>
                            {t.nic_or_reg_no}
                          </span>
                        </td>
                        <td>
                          <a 
                            href={`tel:${t.phone}`} 
                            style={{ color: '#059669', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}
                          >
                            <Phone size={13} /> {t.phone}
                          </a>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 500, color: 'var(--text-primary)' }}>
                            <DoorOpen size={14} style={{ color: '#059669', flexShrink: 0 }} />
                            <span>{t.room_number}</span>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-silver)' }}>
                            <Calendar size={13} style={{ color: 'var(--text-muted)' }} />
                            {t.check_in_date}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <CreditCard size={13} style={{ color: 'var(--accent-emerald)' }} />
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-silver)' }}>
                              {t.total_payments_count || 0} log(s)
                            </span>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button 
                              className="btn-icon edit" 
                              title="Edit Tenant"
                              onClick={() => handleOpenEdit(t)}
                            >
                              <Edit2 size={14} />
                            </button>
                            <button 
                              className="btn-icon delete" 
                              title="Remove Tenant"
                              onClick={() => handleDelete(t)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingTenant ? 'Edit Tenant Information' : 'Register New Tenant'}</h3>
              <button className="btn-icon" onClick={() => setIsModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Full Student / Tenant Name <span className="required">*</span></label>
                  <input 
                    type="text" 
                    className="form-control" 
                    required 
                    placeholder="e.g. Kasun Wickramasinghe"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Tenant Gender <span className="required">*</span></label>
                  <div style={{ display: 'flex', gap: '20px', marginTop: '6px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 500, color: 'var(--text-primary)' }}>
                      <input 
                        type="radio" 
                        name="tenant_gender" 
                        value="Male" 
                        checked={form.gender === 'Male'} 
                        onChange={() => handleGenderChange('Male')} 
                        style={{ accentColor: '#059669', cursor: 'pointer', width: '16px', height: '16px' }}
                      />
                      <span>Male (Boys Hostel Only)</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 500, color: 'var(--text-primary)' }}>
                      <input 
                        type="radio" 
                        name="tenant_gender" 
                        value="Female" 
                        checked={form.gender === 'Female'} 
                        onChange={() => handleGenderChange('Female')} 
                        style={{ accentColor: '#059669', cursor: 'pointer', width: '16px', height: '16px' }}
                      />
                      <span>Female (Girls Hostel Only)</span>
                    </label>
                  </div>
                  <small style={{ color: 'var(--text-muted)', fontSize: '0.74rem', marginTop: '4px', display: 'block' }}>
                    Female students cannot rent in Boys hostels; Male students cannot rent in Girls hostels.
                  </small>
                </div>

                <div className="form-group">
                  <label>NIC or University Student Reg No <span className="required">*</span></label>
                  <input 
                    type="text" 
                    className="form-control" 
                    required 
                    placeholder="e.g. RJT/2022/ICT/012 or 200012345678"
                    value={form.nic_or_reg_no}
                    onChange={(e) => setForm({ ...form, nic_or_reg_no: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Phone Number (10 Digits Sri Lankan) <span className="required">*</span></label>
                  <input 
                    type="tel" 
                    className="form-control" 
                    required 
                    placeholder="0778901234"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                  <small style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>
                    10 digits starting with 07 (e.g. 0771234567, 0719876543)
                  </small>
                </div>

                <div className="form-group">
                  <label>Assign Boarding Room <span className="required">*</span></label>
                  <select 
                    className="form-control" 
                    required
                    value={form.room_id}
                    onChange={(e) => setForm({ ...form, room_id: Number(e.target.value) })}
                  >
                    {rooms.map((r) => {
                      const isCurrentTenantRoom = editingTenant && Number(editingTenant.room_id) === Number(r.room_id);
                      const isFull = Number(r.vacant_beds) <= 0 && !isCurrentTenantRoom;
                      const isGenderMismatch = (form.gender === 'Female' && r.gender_type === 'Boys') ||
                                               (form.gender === 'Male' && r.gender_type === 'Girls');
                      const isDisabled = isFull || isGenderMismatch;

                      let statusNote = '';
                      if (isGenderMismatch) {
                        statusNote = ` [NOT ALLOWED - ${r.gender_type} Hostel]`;
                      } else if (isFull) {
                        statusNote = ` [FULL: ${r.occupied_beds}/${r.capacity} beds taken]`;
                      } else {
                        statusNote = ` [${r.vacant_beds} bed(s) available - LKR ${r.monthly_rent}/mo]`;
                      }

                      return (
                        <option 
                          key={r.room_id} 
                          value={r.room_id} 
                          disabled={isDisabled}
                          style={isDisabled ? { color: '#94a3b8', fontStyle: 'italic' } : {}}
                        >
                          {r.property_name} — {r.room_number} ({r.gender_type} Only){statusNote}
                        </option>
                      );
                    })}
                  </select>
                  <small style={{ color: 'var(--text-muted)', fontSize: '0.74rem', marginTop: '4px', display: 'block' }}>
                    Rooms conflicting with tenant gender or at full capacity cannot be selected.
                  </small>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Check-in Date <span className="required">*</span></label>
                  <input 
                    type="date" 
                    className="form-control" 
                    required 
                    value={form.check_in_date}
                    onChange={(e) => setForm({ ...form, check_in_date: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingTenant ? 'Save Changes' : 'Register Tenant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

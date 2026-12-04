import React, { useState } from 'react';
import { 
  DoorOpen, 
  Plus, 
  Edit2, 
  Trash2, 
  Filter,
  X,
  Building2,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { api } from '../api';

export default function RoomsView({ 
  rooms, 
  properties, 
  onRefresh, 
  notify, 
  confirm 
}) {
  const [propertyFilter, setPropertyFilter] = useState('All');
  const [expandedProps, setExpandedProps] = useState({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);

  const [form, setForm] = useState({
    property_id: '',
    room_number: '',
    capacity: 2,
    monthly_rent: 7000
  });

  const formatLKR = (val) => {
    return 'LKR ' + Number(val || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const handleOpenAdd = () => {
    if (properties.length === 0) {
      notify('Please add a property first before configuring rooms.', 'error');
      return;
    }
    setEditingRoom(null);
    setForm({
      property_id: properties[0]?.property_id || '',
      room_number: '',
      capacity: 2,
      monthly_rent: 7500
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (room) => {
    setEditingRoom(room);
    setForm({
      property_id: room.property_id,
      room_number: room.room_number,
      capacity: room.capacity,
      monthly_rent: room.monthly_rent
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.capacity <= 0) {
      notify('Room capacity must be at least 1 bed.', 'error');
      return;
    }
    if (form.monthly_rent < 0) {
      notify('Monthly rent cannot be negative.', 'error');
      return;
    }

    try {
      if (editingRoom) {
        await api.updateRoom({
          room_id: editingRoom.room_id,
          ...form
        });
        notify('Room updated successfully!', 'success');
      } else {
        await api.createRoom(form);
        notify('Room created successfully!', 'success');
      }
      setIsModalOpen(false);
      onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDelete = (room) => {
    confirm({
      title: 'Delete Room',
      message: `Are you sure you want to delete "${room.room_number}" from "${room.property_name}"? MySQL Foreign Key constraints will prevent deletion if tenants are currently assigned to this room.`,
      confirmText: 'Delete Room',
      onConfirm: async () => {
        try {
          await api.deleteRoom(room.room_id);
          notify('Room deleted successfully!', 'success');
          onRefresh();
        } catch (err) {
          notify(err.message, 'error');
        }
      }
    });
  };

  const filteredRooms = rooms.filter((r) => {
    if (propertyFilter === 'All') return true;
    return String(r.property_id) === String(propertyFilter);
  });

  const propertyGroups = Object.values(
    filteredRooms.reduce((acc, room) => {
      const propId = String(room.property_id);
      if (!acc[propId]) {
        acc[propId] = {
          property_id: propId,
          property_name: room.property_name,
          gender_type: room.gender_type,
          owner_name: room.owner_name,
          rooms: [],
          total_capacity: 0,
          occupied_beds: 0,
        };
      }
      acc[propId].rooms.push(room);
      acc[propId].total_capacity += Number(room.capacity) || 0;
      acc[propId].occupied_beds += Number(room.occupied_beds) || 0;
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Filter size={16} style={{ color: 'var(--text-muted)' }} />
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Filter Property:</span>
          <select 
            className="form-control"
            style={{ width: 'auto', padding: '6px 12px', fontSize: '0.85rem' }}
            value={propertyFilter}
            onChange={(e) => setPropertyFilter(e.target.value)}
          >
            <option value="All">All Boarding Properties ({rooms.length} Rooms)</option>
            {properties.map((p) => (
              <option key={p.property_id} value={p.property_id}>
                {p.property_name}
              </option>
            ))}
          </select>
        </div>

        <button className="btn btn-primary btn-sm" onClick={handleOpenAdd}>
          <Plus size={16} /> Add Room
        </button>
      </div>

      {filteredRooms.length === 0 ? (
        <div className="glass-card empty-state">
          <DoorOpen className="empty-state-icon" />
          <h4>No Rooms Found</h4>
          <p>Create room numbers and specify bed capacities and monthly rent for your boarding house.</p>
          <button className="btn btn-primary btn-sm" style={{ marginTop: '16px' }} onClick={handleOpenAdd}>
            <Plus size={16} /> Add First Room
          </button>
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Property / Room Name</th>
                <th>Gender</th>
                <th>Monthly Rent</th>
                <th>Capacity</th>
                <th>Live Occupancy</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {propertyGroups.map((group) => {
                const isExpanded = !!expandedProps[group.property_id];
                const groupPercent = group.total_capacity > 0
                  ? Math.min(100, Math.round((group.occupied_beds / group.total_capacity) * 100))
                  : 0;
                const isGroupFull = group.total_capacity > 0 && group.occupied_beds >= group.total_capacity;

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
                                {group.rooms.length} {group.rooms.length === 1 ? 'Room' : 'Rooms'}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Owner: {group.owner_name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge badge-gender-${group.gender_type.toLowerCase()}`} style={{ fontSize: '0.74rem', padding: '3px 10px' }}>
                          {group.gender_type}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>—</td>
                      <td>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.86rem' }}>
                          {group.total_capacity} Beds Total
                        </span>
                      </td>
                      <td>
                        <span className={`occupancy-badge ${isGroupFull ? 'full' : group.occupied_beds > 0 ? 'part' : 'vacant'}`} style={{ fontSize: '0.75rem', padding: '3px 10px' }}>
                          {group.occupied_beds} / {group.total_capacity} Occupied ({groupPercent}%)
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                        {isExpanded ? 'Click to collapse' : 'Click to expand'}
                      </td>
                    </tr>

                    {isExpanded && group.rooms.map((room) => {
                      const cap = Number(room.capacity) || 0;
                      const occ = Number(room.occupied_beds) || 0;
                      const vacant = Number(room.vacant_beds) || 0;
                      const isFull = cap > 0 && occ >= cap;
                      const percent = cap > 0 ? Math.min(100, Math.round((occ / cap) * 100)) : 0;

                      return (
                        <tr key={room.room_id} style={{ background: '#FFFFFF' }}>
                          <td>
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              marginLeft: '12px',
                              paddingLeft: '18px',
                              borderLeft: '2px solid #CBD5E1',
                              minHeight: '28px'
                            }}>
                              <DoorOpen size={15} style={{ color: '#059669', flexShrink: 0 }} />
                              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                {room.room_number}
                              </span>
                            </div>
                          </td>
                          <td>
                            <span className={`badge badge-gender-${room.gender_type.toLowerCase()}`} style={{ fontSize: '0.72rem', padding: '3px 9px' }}>
                              {room.gender_type}
                            </span>
                          </td>
                          <td>
                            <strong style={{ color: '#059669', fontSize: '0.9rem' }}>
                              {formatLKR(room.monthly_rent)}
                            </strong>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.86rem' }}>
                              {cap} {cap === 1 ? 'Bed' : 'Beds'}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: vacant > 0 ? '#059669' : '#DC2626', fontWeight: 500 }}>
                              {vacant} bed(s) available
                            </div>
                          </td>
                          <td style={{ minWidth: '175px' }}>
                            <div style={{ marginBottom: '5px' }}>
                              <span className={`occupancy-badge ${isFull ? 'full' : occ > 0 ? 'part' : 'vacant'}`} style={{ fontSize: '0.74rem', padding: '3px 9px' }}>
                                {isFull ? `Full (${occ}/${cap})` : `${occ} / ${cap} Occupied`}
                              </span>
                            </div>
                            <div className="meter-container" style={{ marginTop: 0 }}>
                              <div 
                                className={`meter-bar ${isFull ? 'full' : occ > 0 ? 'mid' : 'low'}`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button 
                                className="btn-icon edit" 
                                title="Edit Room"
                                onClick={() => handleOpenEdit(room)}
                              >
                                <Edit2 size={14} />
                              </button>
                              <button 
                                className="btn-icon delete" 
                                title="Delete Room"
                                onClick={() => handleDelete(room)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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
              <h3>{editingRoom ? 'Edit Room' : 'Add New Room'}</h3>
              <button className="btn-icon" onClick={() => setIsModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Boarding Property <span className="required">*</span></label>
                  <select 
                    className="form-control" 
                    required
                    value={form.property_id}
                    onChange={(e) => setForm({ ...form, property_id: Number(e.target.value) })}
                  >
                    {properties.map((p) => (
                      <option key={p.property_id} value={p.property_id}>
                        {p.property_name} ({p.gender_type})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Room Number / Label <span className="required">*</span></label>
                  <input 
                    type="text" 
                    className="form-control" 
                    required 
                    placeholder="e.g. Room A-101 or 2nd Floor Dorm"
                    value={form.room_number}
                    onChange={(e) => setForm({ ...form, room_number: e.target.value })}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label>Bed Capacity <span className="required">*</span></label>
                    <input 
                      type="number" 
                      min="1" 
                      max="20"
                      className="form-control" 
                      required 
                      value={form.capacity}
                      onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                    />
                    {editingRoom && (
                      <small style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                        Current tenants: {editingRoom.occupied_beds}
                      </small>
                    )}
                  </div>

                  <div className="form-group">
                    <label>Monthly Rent (LKR) <span className="required">*</span></label>
                    <input 
                      type="number" 
                      min="0" 
                      step="100"
                      className="form-control" 
                      required 
                      value={form.monthly_rent}
                      onChange={(e) => setForm({ ...form, monthly_rent: Number(e.target.value) })}
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingRoom ? 'Save Changes' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Status / badge colour maps used by StatusBadge, ProductCard and the portals.
// (Moved from src/data/index.js, which also held unused sample listings — removed.)
export const BADGE_TYPE = { 'Premium':'gold', 'Export Grade':'blue', 'Verified':'green', 'Bulk':'gray', 'New':'blue' };

export const STATUS_COLORS = {
  pending:    { bg:'#FBF4E3', c:'#8A5A0B',  l:'Pending'    },
  awaiting_seller: { bg:'#FBF4E3', c:'#8A5A0B', l:'Awaiting seller' },
  seller_rejected: { bg:'#FBEEEC', c:'#B3372E', l:'Seller declined' },
  requested:  { bg:'#FBF4E3', c:'#8A5A0B',  l:'Requested'  },
  quoted:         { bg:'#EDF2F7', c:'#2F5D8A', l:'Quotation received' },
  quote_rejected: { bg:'#FBEEEC', c:'#B3372E', l:'Quotation declined' },
  quote_expired:  { bg:'#F2F5F1', c:'#66736B', l:'Quotation expired' },
  lab_rejected:   { bg:'#FBEEEC', c:'#B3372E', l:'Lab declined' },
  assigned:       { bg:'#EAF1EB', c:'#256B4A', l:'Approved' },
  sample_collected: { bg:'#EDF2F7', c:'#2F5D8A', l:'Sample collected' },
  in_progress:    { bg:'#EDF2F7', c:'#2F5D8A', l:'In progress' },
  accepted:   { bg:'#EAF1EB', c:'#256B4A',  l:'Accepted'   },
  confirmed:  { bg:'#EDF2F7', c:'#2F5D8A',  l:'Confirmed'  },
  active:     { bg:'#EDF2F7', c:'#2F5D8A',  l:'Active'     },
  in_transit: { bg:'#EDF2F7', c:'#2F5D8A',  l:'In Transit' },
  delivered:  { bg:'#EAF1EB', c:'#256B4A',  l:'Delivered'  },
  completed:  { bg:'#EAF1EB', c:'#256B4A',  l:'Completed'  },
  scheduled:  { bg:'#EDF2F7', c:'#2F5D8A',  l:'Scheduled'  },
  rejected:   { bg:'#FBEEEC', c:'#B3372E',  l:'Rejected'   },
  countered:  { bg:'#FBF4E3', c:'#8A5A0B',  l:'Countered'  },
  cancelled:  { bg:'#F2F5F1', c:'#66736B',  l:'Cancelled'  },
  disputed:   { bg:'#FBEEEC', c:'#9B2C24',  l:'Disputed'   },
  expired:    { bg:'#F2F5F1', c:'#66736B',  l:'Expired'    },
  withdrawn:  { bg:'#F2F5F1', c:'#66736B',  l:'Withdrawn'  },
};

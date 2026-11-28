package quantstream

import (
	"errors"
	"math"
	"sync"
)

// Tick represents a normalized real-time market or on-chain trade print.
type Tick struct {
	Symbol    string
	Price     float64
	Size      float64
	Timestamp int64
}

// Snapshot summarizes rolling VWAP, high/low bounds, and tick count for low-latency UI streaming.
type Snapshot struct {
	Symbol     string  `json:"symbol"`
	LastPrice  float64 `json:"lastPrice"`
	VWAP       float64 `json:"vwap"`
	High       float64 `json:"high"`
	Low        float64 `json:"low"`
	TotalNotional float64 `json:"totalNotional"`
	TotalSize  float64 `json:"totalSize"`
	TickCount  int     `json:"tickCount"`
}

// RingAggregator maintains bounded-memory O(1) rolling market telemetry safe for concurrent Go routines.
type RingAggregator struct {
	mu       sync.RWMutex
	capacity int
	buf      []Tick
	head     int
	count    int
}

func NewRingAggregator(capacity int) (*RingAggregator, error) {
	if capacity <= 0 {
		return nil, errors.New("capacity must be positive")
	}
	return &RingAggregator{
		capacity: capacity,
		buf:      make([]Tick, capacity),
	}, nil
}

func (r *RingAggregator) Ingest(t Tick) error {
	if t.Price <= 0 || t.Size <= 0 || math.IsNaN(t.Price) || math.IsNaN(t.Size) {
		return errors.New("invalid tick price or size")
	}
	r.mu.Lock()
	r.buf[r.head] = t
	r.head = (r.head + 1) % r.capacity
	if r.count < r.capacity {
		r.count++
	}
	r.mu.Unlock()
	return nil
}

func (r *RingAggregator) ComputeSnapshot(symbol string) Snapshot {
	r.mu.RLock()
	defer r.mu.RUnlock()

	if r.count == 0 {
		return Snapshot{Symbol: symbol}
	}

	var notional, vol, last float64
	high := -math.MaxFloat64
	low := math.MaxFloat64

	start := 0
	if r.count == r.capacity {
		start = r.head
	}
	for i := 0; i < r.count; i++ {
		idx := (start + i) % r.capacity
		tk := r.buf[idx]
		notional += tk.Price * tk.Size
		vol += tk.Size
		if tk.Price > high {
			high = tk.Price
		}
		if tk.Price < low {
			low = tk.Price
		}
		if i == r.count-1 {
			last = tk.Price
		}
	}

	return Snapshot{
		Symbol:        symbol,
		LastPrice:     last,
		VWAP:          notional / vol,
		High:          high,
		Low:           low,
		TotalNotional: notional,
		TotalSize:     vol,
		TickCount:     r.count,
	}
}

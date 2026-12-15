CREATE TABLE delivery_agents (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 full_name VARCHAR(140) NOT NULL,
 mobile VARCHAR(20) NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_delivery_agent_center FOREIGN KEY(center_id) REFERENCES centers(id),
 INDEX idx_delivery_agent_center(center_id)
);
CREATE TABLE delivery_plans (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 customer_id BIGINT NOT NULL,
 delivery_agent_id BIGINT NULL,
 milk_type VARCHAR(20) NOT NULL,
 delivery_mode VARCHAR(24) NOT NULL,
 fixed_litres DECIMAL(10,2) NOT NULL DEFAULT 0,
 rate_per_litre DECIMAL(10,2) NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 start_date DATE NOT NULL,
 end_date DATE NULL,
 note VARCHAR(255),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_delivery_plan_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT fk_delivery_plan_customer FOREIGN KEY(customer_id) REFERENCES customers(id),
 CONSTRAINT fk_delivery_plan_agent FOREIGN KEY(delivery_agent_id) REFERENCES delivery_agents(id),
 CONSTRAINT chk_delivery_plan_qty CHECK(fixed_litres >= 0),
 INDEX idx_delivery_plan_center_active(center_id,active)
);
CREATE TABLE delivery_tasks (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 plan_id BIGINT NOT NULL,
 delivery_agent_id BIGINT NULL,
 delivery_date DATE NOT NULL,
 planned_litres DECIMAL(10,2) NOT NULL,
 delivered_litres DECIMAL(10,2) NULL,
 status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
 note VARCHAR(255),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_delivery_task_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT fk_delivery_task_plan FOREIGN KEY(plan_id) REFERENCES delivery_plans(id),
 CONSTRAINT fk_delivery_task_agent FOREIGN KEY(delivery_agent_id) REFERENCES delivery_agents(id),
 CONSTRAINT uq_delivery_task UNIQUE(plan_id,delivery_date),
 INDEX idx_delivery_task_center_date(center_id,delivery_date)
);
CREATE TABLE milk_stock_movements (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 center_id BIGINT NOT NULL,
 movement_date DATE NOT NULL,
 milk_type VARCHAR(20) NOT NULL,
 movement_type VARCHAR(20) NOT NULL,
 quantity_litres DECIMAL(10,2) NOT NULL,
 reference_note VARCHAR(255),
 created_by BIGINT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_stock_center FOREIGN KEY(center_id) REFERENCES centers(id),
 CONSTRAINT fk_stock_user FOREIGN KEY(created_by) REFERENCES app_users(id),
 CONSTRAINT chk_stock_qty CHECK(quantity_litres > 0),
 INDEX idx_stock_center_date(center_id,movement_date)
);

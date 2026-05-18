package com.edutech.supply_of_goods_management.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.Getter;
import lombok.Setter;

import javax.persistence.*;
import java.util.List;

@Entity
@Table(name = "products")
@Getter
@Setter
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "manufacturer_id")
    private Long manufacturerId;

    private String name;
    private String description;
    private double price;

    @Column(name = "stock_quantity")
    private int stockQuantity;

    @Column(name = "image_url")
    private String imageUrl;

    // ✅ Orders linked to product
    @OneToMany(mappedBy = "product")
    @JsonIgnore
    private List<Order> orders;

    // ✅ Inventory linked to product
    @OneToMany(mappedBy = "product")
    @JsonIgnore
    private List<Inventory> inventories;
}
